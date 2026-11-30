package app.sahayogi.pilot;

import android.content.Context;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

final class LocalAssets {
    private LocalAssets() {}

    static File unpack(Context context, String directory, String source) throws IOException {
        File target = new File(context.getFilesDir(), directory);
        File marker = new File(target, ".ready");
        if (!marker.isFile()) {
            copy(context, source, target);
            if (!marker.createNewFile() && !marker.isFile()) throw new IOException("Model not ready");
        }
        return target;
    }

    private static void copy(Context context, String asset, File target) throws IOException {
        String[] entries = context.getAssets().list(asset);
        if (entries != null && entries.length > 0) {
            if (!target.mkdirs() && !target.isDirectory()) throw new IOException("Could not create " + target);
            for (String entry : entries) copy(context, asset + "/" + entry, new File(target, entry));
        } else {
            try (InputStream in = context.getAssets().open(asset)) {
                Files.copy(in, target.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }
        }
    }
}
