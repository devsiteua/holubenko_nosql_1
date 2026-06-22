import os

import certifi
import pandas as pd
from dotenv import load_dotenv
from pymongo import MongoClient
from tqdm import tqdm

load_dotenv()

MONGO_URI = os.environ["MONGO_URI"]
DB_NAME = "spotify"
CSV_PATH = "dataset.csv"
BATCH_SIZE = 1000

client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
db = client[DB_NAME]

db["tracks_raw"].drop()

df = pd.read_csv(CSV_PATH)
print(f"Loaded CSV rows: {len(df)}")

df["explicit"] = df["explicit"].astype(bool)

int_cols = ["popularity", "duration_ms", "key", "mode", "time_signature"]
for col in int_cols:
    df[col] = df[col].astype(int)

float_cols = [
    "danceability",
    "energy",
    "loudness",
    "speechiness",
    "acousticness",
    "instrumentalness",
    "liveness",
    "valence",
    "tempo",
]
for col in float_cols:
    df[col] = df[col].astype(float)

missing_required = df["artists"].isna() | df["track_name"].isna()
records = df[~missing_required].to_dict("records")

print(f"Uploading documents: {len(records)}")

for i in tqdm(range(0, len(records), BATCH_SIZE)):
    db["tracks_raw"].insert_many(records[i : i + BATCH_SIZE])

print(f"Uploaded documents: {db['tracks_raw'].count_documents({})}")
print("Example document:")
print(db["tracks_raw"].find_one())