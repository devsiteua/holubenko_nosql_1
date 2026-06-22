# Завдання 1. Аналітична платформа для музичного стрімінгового сервісу

Домашнє завдання з курсу **NoSQL & Vector Databases**.

Мета роботи: завантажити Spotify Tracks Dataset у MongoDB Atlas, перетворити сирі CSV-дані в документоорієнтовану структуру MongoDB та підготувати базу для подальших запитів і аналітичних агрегацій.

## Налаштування середовища

Для роботи використовується:

- Python 3.12
- MongoDB Atlas
- MongoDB Compass
- mongosh
- PyMongo
- pandas

### Встановлення залежностей

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

У скрипті підключення використовується `certifi`, щоб Python мав актуальний набір SSL-сертифікатів для з'єднання з MongoDB Atlas.

### Змінні середовища

У корені проєкту потрібно створити файл `.env`:

```env
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/?retryWrites=true&w=majority&appName=Cluster0
```

Файл `.env` не додається в Git, тому що містить приватний рядок підключення до MongoDB Atlas.

### Dataset

Використовується файл:

```text
dataset.csv
```

Файл завантажений із Kaggle: **Spotify Tracks Dataset**.

`dataset.csv` також не додається в Git, тому що це великий файл даних.

---

# Частина 1 — Завантаження даних та проєктування схеми

## 1.1. Завантаження сирих даних

Сирі CSV-дані завантажуються в MongoDB Atlas у базу:

```text
spotify
```

і колекцію:

```text
tracks_raw
```

Команда запуску:

```bash
python scripts/01_load_data.py
```

Результат виконання:

```text
Loaded CSV rows: 114000
Uploading documents: 113999
Uploaded documents: 113999
```

Один рядок із CSV був пропущений, тому що скрипт прибирає записи без `artists` або `track_name`.

Приклад документа в `tracks_raw`:

```js
{
  _id: ObjectId("..."),
  "Unnamed: 0": 0,
  track_id: "5SuOikwiRyPMVoIQDJUgSV",
  artists: "Gen Hoshino",
  album_name: "Comedy",
  track_name: "Comedy",
  popularity: 73,
  duration_ms: 230666,
  explicit: false,
  danceability: 0.676,
  energy: 0.461,
  key: 1,
  loudness: -6.746,
  mode: 0,
  speechiness: 0.143,
  acousticness: 0.0322,
  instrumentalness: 0.00000101,
  liveness: 0.358,
  valence: 0.715,
  tempo: 87.917,
  time_signature: 4,
  track_genre: "acoustic"
}
```

На цьому етапі дані ще мають плоску структуру, схожу на таблицю CSV: аудіохарактеристики, назва треку, артисти, жанр і популярність лежать на одному рівні документа.

## 1.2. Трансформація схеми через Aggregation Pipeline

Для перетворення сирих даних використовується MongoDB Aggregation Pipeline у файлі:

```text
scripts/02_transform.js
```

Команда запуску:

```bash
mongosh "$(grep '^MONGO_URI=' .env | cut -d '=' -f2-)" --file scripts/02_transform.js
```

Результат:

```text
Documents in tracks:
113999
```

Після трансформації створюється колекція:

```text
tracks
```

Приклад документа в `tracks`:

```js
{
  _id: ObjectId("..."),
  track_id: "5SuOikwiRyPMVoIQDJUgSV",
  album_name: "Comedy",
  track_name: "Comedy",
  popularity: 73,
  duration_ms: 230666,
  explicit: false,
  track_genre: "acoustic",
  audio_features: {
    danceability: 0.676,
    energy: 0.461,
    loudness: -6.746,
    speechiness: 0.143,
    acousticness: 0.0322,
    instrumentalness: 0.00000101,
    liveness: 0.358,
    valence: 0.715,
    tempo: 87.917,
    key: 1,
    mode: 0,
    time_signature: 4
  },
  duration_sec: 230.7,
  popularity_tier: "high",
  artists: ["Gen Hoshino"]
}
```

## Фінальна схема

У фінальній колекції `tracks` використовується така структура:

| Field | Description |
| --- | --- |
| `track_id` | Ідентифікатор треку |
| `track_name` | Назва треку |
| `album_name` | Назва альбому |
| `artists` | Масив виконавців |
| `popularity` | Популярність треку |
| `popularity_tier` | Рівень популярності: `high`, `medium`, `low` |
| `duration_ms` | Тривалість у мілісекундах |
| `duration_sec` | Тривалість у секундах, округлена до одного знака |
| `explicit` | Чи має трек позначку explicit |
| `track_genre` | Жанр |
| `audio_features` | Вкладений об'єкт з аудіохарактеристиками |

---

## Теоретичні питання

### 1. Чому аудіохарактеристики зберігаються у вкладеному об’єкті `audio_features`?

Аудіохарактеристики винесені в окремий об'єкт `audio_features`, тому що вони описують одну логічну групу властивостей треку: `danceability`, `energy`, `tempo`, `valence`, `loudness` та інші.

У MongoDB це зручно, бо документ може містити вкладені структури. Така схема краще показує зміст даних: основна інформація про трек лежить на верхньому рівні, а технічні аудіопараметри згруповані окремо.

Таке вкладення вигідне, коли поля часто використовуються разом або належать до однієї частини сутності. Наприклад, у запитах можна звертатися до вкладених полів через точкову нотацію:

```js
"audio_features.energy"
"audio_features.danceability"
"audio_features.tempo"
```

Проблеми можуть виникнути, якщо вкладений об'єкт стає дуже великим або якщо його треба часто оновлювати окремо від основного документа. У нашому випадку `audio_features` невеликий і логічно належить самому треку, тому вкладення підходить добре.

### 2. Чому виконавці зберігаються як масив, а не як рядок?

У сирих даних поле `artists` було рядком, наприклад:

```text
Ingrid Michaelson;ZAYN
```

Після трансформації воно стало масивом:

```js
artists: ["Ingrid Michaelson", "ZAYN"]
```

Це зручніше для MongoDB, тому що з масивом простіше робити запити по конкретному виконавцю, групувати статистику по артистах і використовувати оператор `$unwind`.

Наприклад, якщо артистів зберігати одним рядком, то пошук і аналітика по одному артисту були б менш точними. А масив дозволяє MongoDB сприймати кожного виконавця як окреме значення.

### 3. Що таке `$out` і чим він відрізняється від `$merge`?

`$out` — це етап Aggregation Pipeline, який записує результат агрегації в нову колекцію або повністю перезаписує існуючу колекцію.

У цьому завданні `$out` підходить, тому що ми створюємо колекцію `tracks` заново з `tracks_raw`. Перед трансформацією стара версія `tracks` нам не потрібна.

`$merge` працює інакше: він може не повністю перезаписувати колекцію, а об'єднувати нові результати з уже існуючими документами. Його варто використовувати, коли потрібно оновлювати частину даних або додавати нові документи без повного перестворення колекції.

Для цієї домашньої роботи простіше й логічніше використовувати `$out`, бо трансформація виконується як повна побудова фінальної колекції `tracks`.

