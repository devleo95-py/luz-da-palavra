param(
    [Parameter(Mandatory)][string]$ReaderSource,
    [Parameter(Mandatory)][string]$OutputApk
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-BuildTool {
    $buildTool = $args[0]
    $buildArguments = $args[1..($args.Length - 1)]
    & $buildTool @buildArguments
    if ($LASTEXITCODE -ne 0) { throw "Build tool failed ($LASTEXITCODE): $buildTool" }
}

$toolchain = Join-Path $PSScriptRoot 'toolchain'
$javaBin = (Get-ChildItem (Join-Path $toolchain 'jdk') -Filter javac.exe -Recurse | Select-Object -First 1).DirectoryName
$sdkBin = (Get-ChildItem (Join-Path $toolchain 'build-tools') -Filter aapt2.exe -Recurse | Select-Object -First 1).DirectoryName
$androidJar = (Get-ChildItem (Join-Path $toolchain 'platform') -Filter android.jar -Recurse | Select-Object -First 1).FullName
$java = Join-Path $javaBin 'java.exe'
$jar = Join-Path $javaBin 'jar.exe'
$d8 = Join-Path $sdkBin 'lib/d8.jar'
$signer = Join-Path $sdkBin 'lib/apksigner.jar'
$keytool = Join-Path $javaBin 'keytool.exe'
$aapt = Join-Path $sdkBin 'aapt2.exe'
$zipalign = Join-Path $sdkBin 'zipalign.exe'

$build = Join-Path $PSScriptRoot ('build/' + [Guid]::NewGuid().ToString('N'))
$assets = Join-Path $build 'assets'
$reader = Join-Path $assets 'biblia'
$generated = Join-Path $build 'generated'
$classes = Join-Path $build 'classes'
$dexOutput = Join-Path $build 'dex'
New-Item -ItemType Directory -Path $reader,$generated,$classes,$dexOutput -Force | Out-Null

$webFiles = @('index.html','styles.css','biblia.js','edicoes.js','app.js','assets','edicoes')
foreach ($name in $webFiles) {
    Copy-Item -LiteralPath (Join-Path $ReaderSource $name) -Destination $reader -Recurse
}

$appScript = Join-Path $reader 'app.js'
$webCode = Get-Content -Raw -LiteralPath $appScript
if (!$webCode.Contains('link.target = "_blank";')) {
    throw 'The website link handler changed. Check Android browser navigation before building.'
}
$mobileCode = $webCode.Replace('  link.target = "_blank";', '').
    Replace('Leitura neste site', 'Leitura neste app').
    Replace('A leitura abre na fonte, em outra aba.', 'A leitura abre no navegador.').
    Replace(' em outra aba."', ' no navegador."')
[IO.File]::WriteAllText($appScript, $mobileCode, [Text.UTF8Encoding]::new($false))
$appIndex = Join-Path $reader 'index.html'
$webHtml = Get-Content -Raw -LiteralPath $appIndex
if (!$webHtml.Contains('<html lang="pt-BR">')) { throw 'The reader document root changed.' }
$mobileHtml = $webHtml.Replace('<html lang="pt-BR">', '<html lang="pt-BR" data-android-app>')
[IO.File]::WriteAllText($appIndex, $mobileHtml, [Text.UTF8Encoding]::new($false))
$dailyAssets = Join-Path $reader 'versiculos-notificacoes.json'
Invoke-BuildTool 'node' (Join-Path $PSScriptRoot 'prepare-daily-notifications.mjs') $reader $dailyAssets

$resources = Join-Path $build 'resources.zip'
$unsigned = Join-Path $build 'unsigned.apk'
$aligned = Join-Path $build 'aligned.apk'
$apk = Join-Path $build 'luz-da-palavra.apk'
$classJar = Join-Path $build 'classes.jar'
$manifest = Join-Path $PSScriptRoot 'AndroidManifest.xml'
$resourceDir = Join-Path $PSScriptRoot 'res'
$javaSources = @(Get-ChildItem -Path (Join-Path $PSScriptRoot 'src') -Recurse -Filter '*.java' | ForEach-Object FullName)
$rClass = Join-Path $generated 'app/luzdapalavra/biblia/R.java'

Invoke-BuildTool $aapt compile --dir $resourceDir -o $resources
Invoke-BuildTool $aapt link -I $androidJar --manifest $manifest --java $generated -o $unsigned $resources
Invoke-BuildTool (Join-Path $javaBin 'javac.exe') --release 8 -encoding UTF-8 -classpath $androidJar -d $classes @javaSources $rClass
Invoke-BuildTool $jar cf $classJar -C $classes .
Invoke-BuildTool $java -cp $d8 com.android.tools.r8.D8 --min-api 24 --lib $androidJar --output $dexOutput $classJar
# The JDK archive tool writes forward slashes for Android asset paths on Windows.
Invoke-BuildTool $jar uf $unsigned -C $build assets -C $dexOutput classes.dex
Invoke-BuildTool $zipalign -f -p 4 $unsigned $aligned

$signingDir = Join-Path $PSScriptRoot 'signing'
New-Item -ItemType Directory -Path $signingDir -Force | Out-Null
$keystore = Join-Path $signingDir 'luz-da-palavra.p12'
$sealedPassword = Join-Path $signingDir 'password.dpapi'

try {
    if (Test-Path -LiteralPath $keystore) {
        $savedPassword = Get-Content -LiteralPath $sealedPassword | ConvertTo-SecureString
        $env:LUZ_APK_SIGNING_PASSWORD = [Net.NetworkCredential]::new('', $savedPassword).Password
    } else {
        $env:LUZ_APK_SIGNING_PASSWORD = [Convert]::ToHexString(
            [Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        $savedPassword = ConvertTo-SecureString $env:LUZ_APK_SIGNING_PASSWORD -AsPlainText -Force
        ConvertFrom-SecureString $savedPassword | Set-Content -LiteralPath $sealedPassword
        Invoke-BuildTool $keytool -genkeypair -noprompt -keystore $keystore -storetype PKCS12 '-storepass:env' LUZ_APK_SIGNING_PASSWORD -alias luz-da-palavra -keyalg RSA -keysize 3072 -validity 10950 -dname 'CN=Luz da Palavra'
    }

    Invoke-BuildTool $java -jar $signer sign --ks $keystore --ks-key-alias luz-da-palavra --ks-pass env:LUZ_APK_SIGNING_PASSWORD --out $apk $aligned
} finally {
    Remove-Item Env:LUZ_APK_SIGNING_PASSWORD -ErrorAction SilentlyContinue
}

Invoke-BuildTool $java -jar $signer verify --verbose $apk
Invoke-BuildTool $zipalign -c -p 4 $apk
Invoke-BuildTool $aapt dump badging $apk
$apkEntries = [IO.Compression.ZipFile]::OpenRead($apk)
try {
    $requiredEntries = @('classes.dex', 'assets/biblia/index.html', 'assets/biblia/app.js',
        'assets/biblia/assets/biblia.png', 'assets/biblia/edicoes/onbv.json', 'assets/biblia/versiculos-notificacoes.json')
    foreach ($entry in $requiredEntries) {
        if (!$apkEntries.GetEntry($entry)) { throw "Missing Android entry: $entry" }
    }
} finally {
    $apkEntries.Dispose()
}
Copy-Item -LiteralPath $apk -Destination $OutputApk
Get-Item -LiteralPath $OutputApk | Select-Object FullName, Length
