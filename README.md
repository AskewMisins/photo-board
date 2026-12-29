# Photo board

**Cover faces and wipe hidden details before you post a photo. Everything happens on your own phone.**

![Stays on your phone. It never sends your photos. Check every picture yourself. Use it at your own risk, there is no guarantee.](docs/safety.svg)

![Four slides that run on into each other: Polaroids of old paintings on a whiteboard, every face covered by a bear](docs/guide/slides.jpg)

[**Try it in your browser**](https://askewmisins.github.io/photo-board/) · [**Download the Android app**](https://github.com/AskewMisins/photo-board/releases/latest) · [How to use it](#how-to-use-it) · [How it works](#how-it-works)

> [!NOTE]
> **This one runs on your phone, not on a server,** so there's nothing to open to the internet. But it can miss a face, or something else that gives you away. Look at every picture before you post it. What you post is at your own risk.

## Why I made it

Photo board is for parents who care about privacy. You want to share photos of your life, but a small child can't say yes to having their face online.

Once a face is out there, you can't take it back:

- **Strangers** can save the photo and use it for things no parent wants to think about.
- **Big companies** can learn a face and follow a person for years, before that person is old enough to have an opinion.
- **The file itself** can tell where the photo was taken, when, and with which phone.

So the face has to be gone *before* the photo gets anywhere near an app like Instagram. A see-through layer on top doesn't help, because the face is still there underneath. A child can decide about their own face when they are old enough.

I didn't find a tool that did this the way I wanted, so I made one.

## Does it send my photos anywhere?

No.

- **The Android app has no internet permission.** Android itself stops it from going online. It works in flight mode.
- **The web page is told to block every connection.** You need internet to open the page the first time. After that it asks for nothing, and your photos stay in the browser.
- **You can also download the page** as [one file](docs/index.html) and open it on a computer without internet.
- **No account, no ads, no tracking.** GitHub can see that somebody opened the page, like any website can, but never your photos.

A photo only leaves your phone when *you* share it.

## How to use it

The people in these pictures are old paintings. The numbers belong to the red outlines.

### 1. Pick your photos

<img src="docs/guide/1-start.jpg" width="300" alt="The start page with the button Choose photos outlined">

1. Tap **Choose photos** and pick as many as you like, up to 40. In the Android app you can also pick photos in your gallery, tap Share, and choose Photo board.

### 2. Put them in order

<img src="docs/guide/2-photos.jpg" width="300" alt="Six photos with covered faces, with four numbered outlines">

1. How many faces are covered so far. Every face it finds is covered right away.
2. Hold a photo and drag it to change the order.
3. The **×** takes a photo out. It only leaves this page, not your phone.
4. Add more photos.

### 3. Check the faces

<img src="docs/guide/3-faces.jpg" width="300" alt="A painting of two people with both faces covered, with four numbered outlines">

1. Tap a cover to show that face. Tap again to cover it. **Did it miss a face? Tap the face and it gets a cover.**
2. All your photos. Tap one to check it.
3. Choose the cover: a sticker, a blur or your own picture. Swipe sideways for more.
4. **All faces** changes every cover in every photo. **Only this one** changes just the face you tapped last.

### 4. Show one face, blur another

<img src="docs/guide/4-blur.jpg" width="300" alt="One face shown with a dashed ring, the other one blurred, with four numbered outlines">

1. A dashed ring means this face **will be seen**.
2. This face is blurred. Drag it to move it, and drag the blue dot to change the size.
3. **Only this one** is on, so the other covers stay as they are.
4. How strong the blur is. Right is stronger.

A blur looks more natural, but **a sticker is safer**. Someone who knows the child can still recognise a lightly blurred face.

### 5. Choose the look

<img src="docs/guide/5-look.jpg" width="300" alt="The board with six numbered outlines around the choices">

1. The board. Swipe to see the next slides.
2. **How:** a board that runs on from slide to slide, one photo per slide, or only the photos.
3. **Behind:** whiteboard, cork, wood or a color.
4. **Frame:** Polaroid, white edge or none.
5. **Photos:** how big they are and how many fit on a slide.
6. **Tilt:** straight, a little or a lot.

Further down you choose the shape, write words on the board, and save a look to use again.

### 6. Change one photo

<img src="docs/guide/6-one-photo.jpg" width="300" alt="One Polaroid chosen, with four numbered outlines">

1. Tap a photo on the board. Drag it with one finger, turn and size it with two.
2. Or use the buttons.
3. Write something on the Polaroid.
4. Tap **Done**.

### 7. Check and save

<img src="docs/guide/7-save.jpg" width="300" alt="The save page with three numbered outlines">

1. Read this first. It tells you if a photo had no faces, or if a face is showing on purpose.
2. Save the pictures. You can share them from here too, if your phone allows it.
3. These are the finished pictures. **Look at every one before you post it.**

## How it works

![Drawing: the photo is opened, the face finder looks at it, covers are put on, you check, and a new picture is made. All on your own phone](docs/guide/how-it-works.svg)

### What it looks for

It looks for the **shape of a face**: eyes, nose and mouth in the right places. It doesn't know *who* it is, and it doesn't save anything about the face.

- It looks at each photo **up to seven times**: the whole photo, the photo turned on both sides, and four closer looks for small faces in the background.
- When it isn't quite sure, it covers. Too many covers is better than one too few.

### How the cover works

The cover is painted **into** the picture. It isn't a layer that can be taken off. A blur is made from a few big blocks of color, so the details are really gone from the file.

### What gets wiped

The saved picture is painted again from nothing but colors, and then checked. Place, date, phone model, the small preview picture and the old file name don't come along.

## What it can't do

- **It can miss a face.** I tested it on 160 of my own photos, and it found 283 of the 286 faces another program knew about.
- **It sometimes covers something that isn't a face.** Look at photo 3 in the guide: two men, three covers.
- **It doesn't see everything that gives you away.** A school name, a house number, a car plate or a face in a mirror is up to you.
- **It can't help with photos that are already online.**

## Install the Android app

1. Open [the latest version](https://github.com/AskewMisins/photo-board/releases/latest) on your phone and download the `.apk` file.
2. Open it. Android asks if you allow apps from your browser. That's normal for apps outside the Play Store.
3. Want to check my promise? Hold the app's icon, open **App info**, then **Permissions**. Then turn on flight mode and use it.

It needs Android 10 or newer. On an iPhone, use the web page. I haven't tested it there yet.

## For programmers

No frameworks and nothing to install for the page. `python3 build.py` puts everything into one file, `docs/index.html`.

| Part | What it is |
|---|---|
| `app.js` | Photos, faces and covers |
| `board.js` | The board, the looks and saving |
| `engine.js`, `engine/` | The face finder, about 6 KB of code and 209 KB of numbers. It runs in the background, so the page doesn't freeze |
| `android/` | The app around the page |
| `tests/` | The tests, and the script that makes the pictures above |

- **The promise in code:** the `Content-Security-Policy` line in `app.html`, and `android/AndroidManifest.xml` without internet permission.
- **One function, `drawPhoto()`, draws every photo**, on screen and in the saved file, so a cover can't be forgotten in one of them.
- **Tests:** `node tests/phone.mjs docs out tests/walk.mjs photo1.jpg photo2.jpg`. They need Node and Chromium, or set `BROWSER=google-chrome`. `tests/clean.mjs` paints different colors under each cover and checks that the saved picture stays the same.
- **Android:** `KEY=/folder/with/your/key bash android/build.sh 1 1.0`
  **Never put your signing key or its password on GitHub.** Whoever has it can bring out a fake update of your app. Keep it outside this folder.

## How it was made

I'm not a programmer. I decided what it should do, set the rules for safety, used it on my own phone and sent it back when it was wrong. [Claude](https://claude.com/claude-code) wrote the code.

The first version froze with 17 real photos from my phone, because it had only been tested with small ones. That is why the heavy work now runs in the background, and why it's tested with 50-megapixel photos.

## Free to use

Take it, change it, build on it. MIT licence, see `LICENSE`.

Face finder: [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) (MIT). Fonts: Caveat and Barlow Condensed (SIL Open Font License). Their licences are in `licenses/`.
