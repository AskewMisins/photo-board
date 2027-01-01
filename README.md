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

That last one really happens. In 2012 John McAfee, the man behind the antivirus, was hiding from the police. A magazine posted a photo of him, and the location was still inside the file, so everybody knew where he was. He could have used this app.

So the face has to be gone *before* the photo gets anywhere near an app like Instagram. A see-through layer on top doesn't help, because the face is still there underneath. A child can decide about their own face when they are old enough.

I didn't find a tool that did this the way I wanted, so I made one.

## Does it send my photos anywhere?

No.

- **The Android app has no internet permission.** Android itself stops it from going online. It works in flight mode.
- **The web page is told to block every connection.** You need internet to open the page the first time. After that it asks for nothing, and your photos stay in the browser.
- **You can also download the page** as [one file](docs/index.html) and open it on a computer without internet.
- **"Report a problem" sends nothing either.** It shows a text on your screen, and you decide if you copy it.
- **The app may look at your photos only if you say yes,** and only to show them in its own picker. It doesn't ask Android where they were taken.
- **No account, no ads, no tracking.** GitHub can see that somebody opened the page, like any website can, but never your photos.

A photo only leaves your phone when *you* share it.

## How to use it

The people in these pictures are old paintings. The numbers belong to the red outlines.

### 1. Pick your photos

<img src="docs/guide/1-start.jpg" width="300" alt="The start page with the button Choose photos outlined">

1. Tap **Choose photos** and pick as many as you like, up to 60. In the Android app you can also pick photos in your gallery, tap Share, and choose Photo board.

**The Android app has its own picker:**

<img src="docs/guide/1-picker.jpg" width="620" alt="The picker with photos sorted by month, and one photo shown big, with five numbered outlines">

1. Choose an album, or jump to a month. The number shows how many you picked there.
2. **Tap** to pick. The numbers are the order on the board.
3. Add the ones you picked.
4. **Hold** a photo to see it big. Swipe to compare it with the next one, zoom with two fingers.
5. Pick it from here too.

Android asks you once if the app may see your photos. You can say no, or allow only some of them. **Android's own picker still works then.** The web page always uses the picker of your phone or computer.

### 2. Put them in order

<img src="docs/guide/2-photos.jpg" width="300" alt="Six photos with covered faces, with four numbered outlines">

1. How many faces are covered so far. Every face it finds is covered right away.
2. Tap a photo to see it big. Hold it and drag it to change the order.
3. The **×** takes a photo out. It only leaves this page, not your phone.
4. Add more photos.

### 3. Check the faces

<img src="docs/guide/3-faces.jpg" width="300" alt="A painting of two people with both faces covered, with four numbered outlines">

1. Tap a cover to change only that one. **Did it miss a face? Tap the face and it gets a cover.**
2. All your photos. Tap one to check it.
3. What do you want to change: **this photo** or **all photos**? What you changed by hand stays the way it is.
4. Choose the cover: a sticker, a blur or your own picture. Swipe sideways for more.

### 4. Show one face, blur another

<img src="docs/guide/4-blur.jpg" width="300" alt="One face shown with a dashed ring, the other one blurred, with four numbered outlines">

1. A dashed ring means this face **will be seen**.
2. This cover is chosen. **One finger anywhere on the screen moves it, two fingers make it bigger, smaller or turn it.** So your hand isn't in the way.
3. **Covered**, **Shown** or **Take away**. Tap beside the cover when it's good.
4. How strong the blur is. Right is stronger.

A blur looks more natural, but **a sticker is safer**. Someone who knows the child can still recognise a lightly blurred face.

### 5. Choose the look

<img src="docs/guide/5-look.jpg" width="300" alt="The board with five numbered outlines around the choices">

1. The board. Swipe to see the next slides.
2. **Style:** 22 ready looks. The small pictures are your own photos. Swipe sideways for more.
3. **How:** side by side, overlapping, by month, one photo per slide, or only the photos.
4. **Behind:** what the photos lie on.
5. **Frame:** Polaroid, white edge or none.

Further down you choose how big and how tilted the photos are, the shape of the slides, and words for the board. You can save a look to use it again.

![Twelve of the styles, each with the same old paintings](docs/guide/styles.jpg)

**By month** makes a slide for every month that has photos, with the name of the month on it. Good for a whole year in one post. Is a photo in the wrong month? Tap it and choose another one.

### 6. Change one photo

<img src="docs/guide/6-one-photo.jpg" width="300" alt="One Polaroid chosen, with five numbered outlines"> <img src="docs/guide/6-crop.jpg" width="300" alt="The photo behind its frame, with four numbered outlines">

On the left:

1. Tap a photo on the board. Then one finger moves it, two fingers size and turn it.
2. **Move the photo in the frame** opens the page on the right.
3. Or use the buttons.
4. Write something on the Polaroid.
5. Tap **Done**.

On the right:

1. The frame stands still. **Move the photo behind it** and zoom with two fingers, until the right part shows.
2. Show the **whole photo**. The frame gets its shape then.
3. Put it back the way it was.
4. Tap **Done**.

The app tries to keep every head it found inside the frame by itself.

### 7. Check and save

<img src="docs/guide/7-save.jpg" width="300" alt="The save page with three numbered outlines">

1. Read this first. It tells you if a photo had no faces, or if a face is showing on purpose.
2. Save the pictures. You can share them from here too, if your phone allows it.
3. These are the finished pictures. **Look at every one before you post it.**

### 8. Something goes wrong?

<img src="docs/guide/8-report.jpg" width="620" alt="The bottom of the first page and the report page, with six numbered outlines">

1. **Your version.** Tap it to see on GitHub if there's a new one. The app never looks by itself.
2. **Report a problem.** Small and grey, at the bottom of the first page. If the app stopped while you were using it, it asks once if you want to see the report.
3. **The whole report.** This is everything there is. **I can't see it unless you send it to me.**
4. **Copy** it.
5. **Open GitHub** opens a new bug report in your browser. Nothing is filled in, you paste it yourself.
6. **Clear** wipes the list.

**In the report:** the version, your phone model, memory and storage, errors, and the last things the app did, like "opened Faces". **Not in it:** photos, file names, titles you typed, or anything about faces. The list stays on your phone and forgets everything after 7 days.

Bug reports on GitHub are public. Did you find a security problem? Use the [private form](https://github.com/AskewMisins/photo-board/security/advisories/new) instead. Want credit for finding a bug? Say so, and your name goes in the list of changes.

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

## What's new

**1.2.1:** the report names the right web engine.

**1.2:** its own photo picker, 22 styles, a slide for every month, choose which part of a photo shows, and covers you can move from anywhere on the screen. Also "Report a problem". Everything else is in [the list of changes](CHANGELOG.md).

## What's coming

This project isn't abandoned. I use it myself. I fix what annoys me, and what you report. **Tell me which style you miss.**

## Can I help?

**Ideas and bug reports: yes, please.** [Open an issue](https://github.com/AskewMisins/photo-board/issues) and tell me what you miss or what went wrong.

**Code: not for now.** This app sees your private photos. I don't want to answer for something a stranger hid in it, so I don't take code from others. That's no judgement about you.

**Want to do it your own way?** Go ahead. Make your own copy, change it and share it.

## For programmers

No frameworks and nothing to install for the page. `python3 build.py` puts everything into one file, `docs/index.html`.

| Part | What it is |
|---|---|
| `app.js` | Photos, faces and covers |
| `pick.js` | Photos shown big, the part that shows in the frame, and the app's own picker |
| `board.js`, `scenes.js` | The board, the styles, the backgrounds and saving |
| `report.js` | "Report a problem". The steps come from a fixed list of words, and error texts are cleaned first |
| `engine.js`, `engine/` | The face finder, about 6 KB of code and 209 KB of numbers. It runs in the background, so the page doesn't freeze |
| `android/` | The app around the page |
| `tests/` | The tests, and the script that makes the pictures above |

- **The promise in code:** the `Content-Security-Policy` line in `app.html`, and `android/AndroidManifest.xml` without internet permission.
- **One function, `drawPhoto()`, draws every photo**, on screen and in the saved file, so a cover can't be forgotten in one of them.
- **Tests:** `node tests/phone.mjs docs out tests/walk.mjs photo1.jpg photo2.jpg`. They need Node and Chromium, or set `BROWSER=google-chrome`. `tests/clean.mjs` paints different colors under each cover and checks that the saved picture stays the same. `tests/fingers.mjs` and `tests/picker.mjs` try every finger movement. `tests/report.mjs` puts names, addresses and file names into errors and checks that none of them reach the report.
- **Android:** `KEY=/folder/with/your/key bash android/build.sh 5 1.2.1`. The version must be the same as in `report.js`.
  **Never put your signing key or its password on GitHub.** Whoever has it can bring out a fake update of your app. Keep it outside this folder.

## How it was made

I'm not a programmer. I decided what it should do, set the rules for safety, used it on my own phone and sent it back when it was wrong. [Claude](https://claude.com/claude-code) wrote the code.

The first version froze with 17 real photos from my phone, because it had only been tested with small ones. That is why the heavy work now runs in the background, and why it's tested with 50-megapixel photos.

## Free to use

Take it, change it, build on it. MIT licence, see `LICENSE`.

Face finder: [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) (MIT). Fonts: Caveat and Barlow Condensed (SIL Open Font License). Their licences are in `licenses/`.
