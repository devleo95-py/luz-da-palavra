# Luz da Palavra

Leitor bíblico em português para navegador e Android.

Abra `web/index.html` por um servidor HTTP estático para carregar as edições locais. Os créditos, as fontes e as licenças de cada edição acompanham o leitor.

Para compilar no Windows, configure o JDK e as ferramentas Android nos subdiretórios `jdk`, `build-tools` e `platform` de `android/toolchain`. Execute no PowerShell, na raiz do repositório.

```powershell
.\android\build-apk.ps1 -ReaderSource ./web -OutputApk ./Luz-da-Palavra.apk
```

O script gera uma assinatura local quando o perfil ainda não tem um certificado. Preserve o certificado de produção no ambiente de assinatura para publicar atualizações da mesma instalação.
