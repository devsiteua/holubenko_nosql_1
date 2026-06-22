const database = db.getSiblingDB("spotify");

print("\n=== Завдання 1. Аналіз запиту та індексація ===");

const query1 = {
  track_genre: "pop",
  "audio_features.danceability": { $gte: 0.7 }
};

const sort1 = {
  popularity: -1
};

try {
  database.tracks.dropIndex("idx_genre_popularity_danceability");
} catch (error) {
  print("Index idx_genre_popularity_danceability does not exist yet.");
}

print("\n--- Explain before index ---");

const beforeIndex = database.tracks
  .find(query1)
  .sort(sort1)
  .explain("executionStats");

printjson({
  winningPlan: beforeIndex.queryPlanner.winningPlan,
  executionStats: {
    executionTimeMillis: beforeIndex.executionStats.executionTimeMillis,
    totalDocsExamined: beforeIndex.executionStats.totalDocsExamined,
    totalKeysExamined: beforeIndex.executionStats.totalKeysExamined,
    nReturned: beforeIndex.executionStats.nReturned
  }
});

print("\n--- Creating index ---");

database.tracks.createIndex(
  {
    track_genre: 1,
    popularity: -1,
    "audio_features.danceability": 1
  },
  {
    name: "idx_genre_popularity_danceability"
  }
);

print("\n--- Explain after index ---");

const afterIndex = database.tracks
  .find(query1)
  .sort(sort1)
  .explain("executionStats");

printjson({
  winningPlan: afterIndex.queryPlanner.winningPlan,
  executionStats: {
    executionTimeMillis: afterIndex.executionStats.executionTimeMillis,
    totalDocsExamined: afterIndex.executionStats.totalDocsExamined,
    totalKeysExamined: afterIndex.executionStats.totalKeysExamined,
    nReturned: afterIndex.executionStats.nReturned
  }
});

print("\n=== Завдання 2. Індекс для інших полів ===");

const query2 = {
  "audio_features.instrumentalness": { $gt: 0.5 },
  "audio_features.speechiness": { $lt: 0.1 },
  explicit: false
};

try {
  database.tracks.dropIndex("idx_work_music_features");
} catch (error) {
  print("Index idx_work_music_features does not exist yet.");
}

print("\n--- Creating index for work music search ---");

database.tracks.createIndex(
  {
    explicit: 1,
    "audio_features.instrumentalness": 1,
    "audio_features.speechiness": 1
  },
  {
    name: "idx_work_music_features"
  }
);

print("\n--- Explain with work music index ---");

const workMusicExplain = database.tracks
  .find(query2)
  .explain("executionStats");

printjson({
  winningPlan: workMusicExplain.queryPlanner.winningPlan,
  executionStats: {
    executionTimeMillis: workMusicExplain.executionStats.executionTimeMillis,
    totalDocsExamined: workMusicExplain.executionStats.totalDocsExamined,
    totalKeysExamined: workMusicExplain.executionStats.totalKeysExamined,
    nReturned: workMusicExplain.executionStats.nReturned
  }
});

print("\n=== Завдання 3. Покривний запит ===");

const coveredQueryExplain = database.tracks
  .find(
    {
      track_genre: "pop",
      popularity: { $gte: 70 }
    },
    {
      _id: 0,
      track_genre: 1,
      popularity: 1,
      "audio_features.danceability": 1
    }
  )
  .explain("executionStats");

printjson({
  winningPlan: coveredQueryExplain.queryPlanner.winningPlan,
  executionStats: {
    executionTimeMillis: coveredQueryExplain.executionStats.executionTimeMillis,
    totalDocsExamined: coveredQueryExplain.executionStats.totalDocsExamined,
    totalKeysExamined: coveredQueryExplain.executionStats.totalKeysExamined,
    nReturned: coveredQueryExplain.executionStats.nReturned
  }
});
