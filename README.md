# Internship Tracker

**Find internships you can actually get, and keep track of every one.** Free, forever. It runs on your own computer. Nothing you type is collected by anyone.

You answer a few questions about your degree and where you want to work, and add your CV. An AI then searches the web for internships that fit, and the app opens every link to check it's real. For each role you pick, it writes a one-page CV. Each line is checked against your own CV, so nothing gets made up. It also writes a cover letter draft and an interview prep list. Then you track every application in one place.

![The Roles page: a table of roles with a map of rings drawn out from home](docs/roles.webp)

<sub>Screens from a test run. The companies are made up.</sub>

---

## Contents

1. [Before you start](#1-before-you-start)
2. [Start it for the first time](#2-start-it-for-the-first-time) (about 5 minutes)
3. [Set it up in your browser](#3-set-it-up-in-your-browser) (about 15 minutes)
4. [Every time after that](#4-every-time-after-that)
5. [Stopping it](#5-stopping-it)
6. [Your privacy](#6-your-privacy)
7. [If something goes wrong](#7-if-something-goes-wrong)
8. [How it works](#8-how-it-works)
9. [For developers](#9-for-developers)

---

## 1. Before you start

You need:

- **A laptop or desktop** running Mac, Windows or Linux. It doesn't work on a phone. Once it's running, it looks and works the same on every computer.
- **Your CV as a PDF.** If it's a Word file, open it in Word and choose *File > Save As > PDF*.
- **A Google account** (a Gmail address is fine). This is optional. It gets you a free key so the app can do the AI steps on its own. Without one, you copy and paste each step into any AI chat you already use, such as ChatGPT or Microsoft Copilot.

You don't need to know how to code. You'll type five short lines into a window called Terminal. Each one is written out below for you to copy.

---

## 2. Start it for the first time

Pick your computer. Do each step in order. **To copy a line:** select it, press <kbd>Cmd</kbd>+<kbd>C</kbd> on a Mac or <kbd>Ctrl</kbd>+<kbd>C</kbd> on Windows, then paste it into the Terminal window and press <kbd>Enter</kbd>.

### On a Mac

**Step 1. Open Terminal.** Press <kbd>Cmd</kbd>+<kbd>Space</kbd>, type `Terminal`, press <kbd>Enter</kbd>. A window with a blinking cursor opens.

**Step 2. Check Python is there.** Copy this line, paste it into Terminal, press <kbd>Enter</kbd>:

```
python3 --version
```

- If it shows **Python 3.9** or any higher number, go to step 3.
- If a box pops up asking to install "command line developer tools", click **Install**, wait for it to finish (a few minutes), then run the line above again.
- If it says `command not found`, install Python from [python.org/downloads](https://www.python.org/downloads/) (the big yellow button), then close Terminal, open it again and repeat this step.

**Step 3. Download the app.** Copy these three lines, paste them into Terminal and press <kbd>Enter</kbd>. They download the app into your home folder and unzip it.

```
cd ~
curl -L -o internship-tracker.zip https://github.com/mitchellsrm/internship-tracker/archive/refs/heads/main.zip
python3 -m zipfile -e internship-tracker.zip .
```

**Step 4. Start it.** Copy, paste, <kbd>Enter</kbd>:

```
cd ~/internship-tracker-main && python3 start.py
```

Your web browser opens the app at **http://localhost:8000**. If it doesn't, open your browser and type that address in yourself. **Keep the Terminal window open** while you use the app.

### On Windows

**Step 1. Open PowerShell.** Press the <kbd>Windows</kbd> key, type `PowerShell`, press <kbd>Enter</kbd>. A blue or black window opens.

**Step 2. Check Python is there.** Copy this line, paste it into PowerShell (right-click pastes), press <kbd>Enter</kbd>:

```
py --version
```

- If it shows **Python 3.9** or any higher number, go to step 3.
- If it shows an error, install Python from [python.org/downloads](https://www.python.org/downloads/). Run the installer and **tick "Add python.exe to PATH"** at the bottom of its first screen before you click *Install Now*. Then close PowerShell, open it again and repeat this step.

**Step 3. Download the app.** Copy these three lines, paste them into PowerShell and press <kbd>Enter</kbd>:

```
cd ~
curl.exe -L -o internship-tracker.zip https://github.com/mitchellsrm/internship-tracker/archive/refs/heads/main.zip
py -m zipfile -e internship-tracker.zip .
```

**Step 4. Start it.** Copy, paste, <kbd>Enter</kbd>:

```
cd ~\internship-tracker-main; py start.py
```

Your web browser opens the app at **http://localhost:8000**. If it doesn't, open your browser and type that address in yourself. **Keep the PowerShell window open** while you use the app. If Windows asks whether to let Python use the network, choose **Allow**. The app only talks to your own computer and to the websites it checks.

### On Linux

Python 3 is almost always installed already. In a terminal:

```
cd ~
curl -L -o internship-tracker.zip https://github.com/mitchellsrm/internship-tracker/archive/refs/heads/main.zip
python3 -m zipfile -e internship-tracker.zip .
cd ~/internship-tracker-main && python3 start.py
```

### Prefer git?

Mac or Linux, copy this one line:

```
cd ~ && git clone https://github.com/mitchellsrm/internship-tracker.git && cd internship-tracker && python3 start.py
```

Windows (PowerShell):

```
cd ~; git clone https://github.com/mitchellsrm/internship-tracker.git; cd internship-tracker; py start.py
```

To start it again later: `cd ~/internship-tracker && python3 start.py` (Windows: `cd ~\internship-tracker; py start.py`).

---

## 3. Set it up in your browser

From here on, everything happens in your browser, and the app explains each step as you go. In short:

![Setup: the "Where would you work?" step, with a map that fills in as you type places](docs/setup-places.webp)

1. **Your studies.** University, degree, year, when you graduate.
2. **What you want.** Summer internship or placement year, and the kinds of role. It suggests kinds that match your degree.
3. **Where.** Where you'll live, places you could commute to, places you'd move to, and whether to look in the rest of your country or abroad. The map draws these as rings out from home.
4. **Right to work.** The countries where you can work without a visa, so it doesn't show you roles you can't take.
5. **Your CV.** Drop in your PDF. The app reads it on your computer and shows you exactly what the AI will see, with your name, email, phone, links and postcode taken out.
6. **Connect an AI.** Choose one:
   - **Automatic (recommended).** The app shows you, step by step, how to get a **free key from Google AI Studio**. You sign in with your Google account and press *Create API key*. You don't add a payment card. Paste the key in, press *Test the key*, and the app runs every AI step itself.
   - **Copy and paste.** No key. At each step the app gives you a prompt to copy into any AI chat (Gemini, ChatGPT, Microsoft Copilot). You paste the reply back in.
7. **Check your facts.** The AI pulls the facts out of your CV and asks a few questions to fill gaps. You can remove anything you never want on a CV.

Then press **Find roles**. Each kind of role is one search round. In automatic mode a round takes a minute or two. Every link is opened on your computer. Broken links go back to the AI to fix, and roles that have closed are removed.

On the **CVs** page, tick the roles you'll apply to and press **Make CVs**. Each CV is written from your checked facts only. Any line your facts don't back up is taken out before you see it. Each CV also comes with a cover letter draft and a list of what the role asks for that you have, partly have, or don't yet have.

![A finished CV with its checks and a cover letter draft](docs/cv.webp)

On the **Roles** page, set each application's stage (*Applied*, *Interview*, *Offer* and so on) and keep notes. Select a place on the map to see only the roles there.

### About the free allowance

Google's free allowance is small and resets once a day. A full first run can use most of a day's allowance. If it runs out, the app says so, pauses, and carries on by itself the next time it's open after the reset. You don't lose anything. In copy-and-paste mode there's no limit from this app. Each AI chat has its own.

---

## 4. Every time after that

The first time it starts, the app leaves a **Start Internship Tracker** file in the `internship-tracker-main` folder in your home folder.

- **Mac:** double-click **Start Internship Tracker** (in Finder: *Go > Home > internship-tracker-main*). The first time, your Mac might ask if you're sure. Choose **Open**.
- **Windows:** double-click **Start Internship Tracker** in the `internship-tracker-main` folder in your user folder.
- **Or** type the line from step 4 again: `cd ~/internship-tracker-main && python3 start.py` on a Mac, `cd ~\internship-tracker-main; py start.py` on Windows.

Everything you did last time is still there.

---

## 5. Stopping it

Close the Terminal or PowerShell window, or click inside it and press <kbd>Ctrl</kbd>+<kbd>C</kbd>. Your work is already saved. If you close the window while an AI step is running, that step starts again next time.

---

## 6. Your privacy

This is built to be **for good, for free, forever, without data extraction.**

- **Everything is stored on your computer**, in the `my-data` folder inside `internship-tracker-main`. There's no account, no server of ours, no analytics and no tracking. The app makes no web requests of its own except the ones listed here.
- **Your name, email, phone, links and postcode never go to an AI.** They're taken out of your CV on your computer before anything is sent. They only go back in when the app makes your CV PDFs, also on your computer.
- **What the AI does see:** your studies, the places and right-to-work answers you gave, your CV with those details taken out, your answers to its questions, and the roles it found.
- **Google and the free key:** Google says it may use what free accounts send to improve its products. If you'd rather it didn't, use copy and paste with an AI whose settings you control.
- **Your key** is saved only in `my-data/settings.json` and is only ever sent to Google. You can forget it on the *AI connection* page.
- **The link checker** visits each job advert's web address from your computer, like opening it in a browser.
- **To delete everything,** delete the `internship-tracker-main` folder.

---

## 7. If something goes wrong

| What you see | What to do |
|---|---|
| `python3: command not found` (Mac) or `py` isn't recognised (Windows) | Install Python from [python.org/downloads](https://www.python.org/downloads/). On Windows tick **Add python.exe to PATH**. Close and reopen Terminal or PowerShell, then try again. |
| `No such file or directory` after `cd ~/internship-tracker-main` | The download or unzip step didn't finish. Run the three lines from step 3 again. |
| The browser didn't open | Open it yourself and go to **http://localhost:8000**. If the Terminal says a different number, such as 8001, use that. |
| "The app on your computer isn't answering" | The Terminal or PowerShell window was closed. Start it again (section 4) and reload the page. |
| "Google didn't accept this key" | Copy the whole key again from Google AI Studio. It usually starts with `AIza` or `AQ.`. Or make a new key there. |
| "Paused: the free allowance is used up" | Nothing to do. It carries on by itself after the daily reset while the app is open. You can also switch to copy and paste on the *AI connection* page. |
| "Web search isn't available on your key" | Search steps switch to copy and paste. Paste each search prompt into the [Gemini app](https://gemini.google.com/app), which can search the web, and paste its reply back. |
| A certificate or SSL error on a Mac | Run `open "/Applications/Python 3.13/Install Certificates.command"`, changing 3.13 to your version. The app also tries to fix this by itself. |
| "We couldn't find much text in that file" | Your PDF is probably a scan or an image. Use *Paste the text of your CV instead* on the CV step. |
| Anything else | [Open an issue](https://github.com/mitchellsrm/internship-tracker/issues) and say what you did and what you saw. Don't include your CV or your key. |

---

## 8. How it works

The app follows one rule: **check, don't trust.** Anything an AI produces is checked on your computer before it's shown to you as fact.

```
your answers + CV  ──>  CV with your details taken out  ──>  AI: pull out facts, ask questions
                                                              │
                                    every quote is matched word for word against your CV
                                                              │
search rounds (one per kind of role)  ──>  AI finds roles  ──>  every link opened and checked
                                                              │
                     broken or closed links go back to the AI once; still broken means removed
                                                              │
you pick roles  ──>  AI writes CVs from your facts  ──>  every line checked against those facts
                                                              │
                     unsupported lines go back to the AI once; still unsupported means cut
                                                              │
                                          one-page PDF made on your computer, with your details
```

- **The CV check** fails any line with a number, name or skill that isn't in the facts it cites. It also fails banned filler words and em dashes, and warns about lines that drop a qualifier such as "in a team of 4". The rules are in `engine/rules.json`.
- **The link check** opens each advert and looks for the company name or job title on the page. It also looks for words like "no longer accepting applications".
- **Searches look for roles you're eligible for:** your year of study, graduation date and right to work go into every search prompt. The prompts are in `prompts/`, and they work with any AI.
- **Interruptions are safe.** Every step is saved in `my-data/tasks.json`. A paused or half-finished step picks up where it stopped.

---

## 9. For developers

Forks are welcome. Make it your own.

- **No installs and no build step.** The server is Python 3.9+ standard library only (`start.py`, `engine/`). The app is plain HTML, CSS and JavaScript modules in `app/`. The font (Atkinson Hyperlegible Next, SIL OFL) and the PDF reader (pdf.js, Apache 2.0) are bundled, so the app makes no requests to other websites.
- **Security.** The server only listens on `127.0.0.1`. It refuses other host names and refuses API calls without its own header. It sends a strict Content Security Policy. Text from the AI or the web is always set as text, never as HTML.
- **Layout:**
  - `engine/server.py`: routes.
  - `engine/pipeline.py`: AI steps, the task queue and the worker.
  - `engine/gemini.py`: the Gemini API.
  - `engine/links.py`: the link checker.
  - `engine/cvcheck.py`: the CV fact check.
  - `engine/pdfcv.py`: a pure-Python PDF writer.
  - `engine/redact.py`: takes personal details out of the CV.
  - `app/js/*`: the screens.
  - `prompts/*.md`: the AI prompts.
- **Tests:** `python3 tests/run.py` runs the unit tests. It then runs a full browser test that drives every screen against a fake Gemini (`tests/mock_gemini.py`), with a throwaway data folder. The browser test needs Node with Playwright. Set `AXE=path/to/axe.min.js` to add accessibility checks. It never touches your `my-data` folder or the real Gemini.
- **Settings for testing:** `IT_DATA_DIR` moves the data folder, `IT_GEMINI_BASE` points at another Gemini-compatible address, and `python3 start.py --port 8100 --no-browser` sets the port and doesn't open a browser.

Licence: MIT (see `LICENSE`).
