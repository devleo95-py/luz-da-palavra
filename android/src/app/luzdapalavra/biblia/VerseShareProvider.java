package app.luzdapalavra.biblia;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.UUID;

public final class VerseShareProvider extends ContentProvider {
    private static final String AUTHORITY_SUFFIX = ".cartoes";
    private static final String PNG_PREFIX = "data:image/png;base64,";
    private static final long MAX_AGE = 86_400_000L;

    static Uri createCard(Context context, String data) throws IOException {
        if (!data.startsWith(PNG_PREFIX) || data.length() > 1_000_000) {
            throw new IOException("Invalid share card");
        }
        byte[] image = Base64.decode(data.substring(PNG_PREFIX.length()), Base64.DEFAULT);
        File directory = cardsDirectory(context);
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Cannot create card directory");
        File[] oldCards = directory.listFiles();
        if (oldCards != null) {
            long expiry = System.currentTimeMillis() - MAX_AGE;
            for (File card : oldCards) {
                if (card.isFile() && card.lastModified() < expiry) card.delete();
            }
        }
        File card = new File(directory, "versiculo-" + UUID.randomUUID() + ".png");
        try (FileOutputStream output = new FileOutputStream(card)) {
            output.write(image);
        }
        return new Uri.Builder().scheme("content").authority(context.getPackageName() + AUTHORITY_SUFFIX)
                .appendPath(card.getName()).build();
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public String getType(Uri uri) {
        return "image/png";
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!"r".equals(mode)) throw new FileNotFoundException("Read-only card");
        return ParcelFileDescriptor.open(cardFor(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] args, String order) {
        File card = cardFor(uri);
        String[] columns = projection == null
                ? new String[]{ OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE } : projection;
        MatrixCursor cursor = new MatrixCursor(columns);
        Object[] row = new Object[columns.length];
        for (int index = 0; index < columns.length; index++) {
            if (OpenableColumns.DISPLAY_NAME.equals(columns[index])) row[index] = "Luz-da-Palavra.png";
            if (OpenableColumns.SIZE.equals(columns[index])) row[index] = card.length();
        }
        cursor.addRow(row);
        return cursor;
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException();
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] args) {
        throw new UnsupportedOperationException();
    }

    @Override
    public int delete(Uri uri, String selection, String[] args) {
        throw new UnsupportedOperationException();
    }

    private File cardFor(Uri uri) {
        Context context = getContext();
        String name = uri.getLastPathSegment();
        if (context == null || !((context.getPackageName() + AUTHORITY_SUFFIX).equals(uri.getAuthority()))
                || uri.getPathSegments().size() != 1 || name == null || !name.matches("versiculo-[0-9a-f-]{36}\\.png")) {
            throw new IllegalArgumentException("Invalid share card path");
        }
        return new File(cardsDirectory(context), name);
    }

    private static File cardsDirectory(Context context) {
        return new File(context.getCacheDir(), "cartoes");
    }
}
