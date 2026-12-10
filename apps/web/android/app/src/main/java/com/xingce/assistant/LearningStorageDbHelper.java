package com.xingce.assistant;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

/**
 * Native SQLite storage (WAL mode) backing large learning payloads,
 * preserving legacy SharedPreferences compatibility and empty-string tombstones.
 */
public class LearningStorageDbHelper extends SQLiteOpenHelper {
    private static final String DB_NAME = "xiaoan_learning_v1.db";
    private static final int DB_VERSION = 1;
    private static final String TABLE = "kv_store";

    private static volatile LearningStorageDbHelper instance;

    public static LearningStorageDbHelper getInstance(Context ctx) {
        if (instance == null) {
            synchronized (LearningStorageDbHelper.class) {
                if (instance == null) {
                    instance = new LearningStorageDbHelper(ctx.getApplicationContext());
                }
            }
        }
        return instance;
    }

    private LearningStorageDbHelper(Context context) {
        super(context, DB_NAME, null, DB_VERSION);
    }

    @Override
    public void onConfigure(SQLiteDatabase db) {
        super.onConfigure(db);
        db.enableWriteAheadLogging();
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL(
            "CREATE TABLE IF NOT EXISTS " + TABLE + " (" +
            "k TEXT PRIMARY KEY NOT NULL, " +
            "v TEXT NOT NULL, " +
            "updated_at INTEGER NOT NULL)"
        );
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        onCreate(db);
    }

    public synchronized String getValue(String key) {
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor c = db.rawQuery("SELECT v FROM " + TABLE + " WHERE k = ? LIMIT 1", new String[]{key})) {
            if (c.moveToFirst()) {
                return c.getString(0);
            }
            return null;
        }
    }

    public synchronized boolean putValue(String key, String value) {
        if (key == null || value == null) return false;
        try {
            SQLiteDatabase db = getWritableDatabase();
            ContentValues cv = new ContentValues();
            cv.put("k", key);
            cv.put("v", value);
            cv.put("updated_at", System.currentTimeMillis());
            return db.insertWithOnConflict(TABLE, null, cv, SQLiteDatabase.CONFLICT_REPLACE) != -1;
        } catch (Throwable err) {
            return false;
        }
    }

    public synchronized boolean checkpointWal() {
        try {
            SQLiteDatabase db = getWritableDatabase();
            try (Cursor c = db.rawQuery("PRAGMA wal_checkpoint(PASSIVE)", null)) {
                if (c != null) c.moveToFirst();
            }
            return true;
        } catch (Throwable err) {
            return false;
        }
    }

    public synchronized String getStatsJson(android.content.Context context) {
        long dbBytes = 0L;
        long walBytes = 0L;
        int keyCount = 0;
        String journalMode = "wal";
        try {
            java.io.File dbFile = context.getDatabasePath(DB_NAME);
            if (dbFile != null && dbFile.exists()) {
                dbBytes = dbFile.length();
                java.io.File walFile = new java.io.File(dbFile.getPath() + "-wal");
                if (walFile.exists()) {
                    walBytes = walFile.length();
                }
            }
            SQLiteDatabase db = getReadableDatabase();
            try (Cursor countCursor = db.rawQuery("SELECT COUNT(*) FROM " + TABLE, null)) {
                if (countCursor != null && countCursor.moveToFirst()) {
                    keyCount = countCursor.getInt(0);
                }
            }
            try (Cursor modeCursor = db.rawQuery("PRAGMA journal_mode", null)) {
                if (modeCursor != null && modeCursor.moveToFirst()) {
                    String m = modeCursor.getString(0);
                    if (m != null && !m.isEmpty()) journalMode = m;
                }
            }
        } catch (Throwable ignored) {
            // keep defaults
        }
        return "{\"engine\":\"sqlite-wal\",\"dbBytes\":" + dbBytes
                + ",\"walBytes\":" + walBytes
                + ",\"keyCount\":" + keyCount
                + ",\"journalMode\":\"" + journalMode.replace("\"", "") + "\"}";
    }
}
