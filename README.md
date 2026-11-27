<div align="center">

# Splitzy

### Split expenses. Settle effortlessly.

Keep group spending fair and stress-free. Track who paid, divide costs, and see exactly who owes whom — all from your browser.

**[🚀 Try Splitzy live](https://rjkrishna29.github.io/Splitzy/)**

<br>

![HTML5](https://img.shields.io/badge/HTML5-markup-orange?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-styles-blue?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-yellow?logo=javascript&logoColor=black)
![No dependencies](https://img.shields.io/badge/dependencies-none-brightgreen)

</div>

---

## About

Splitzy is a lightweight expense-splitting website for trips, dinners, shared homes, and any occasion where a group shares costs. Add your group, record expenses and contributions, then let Splitzy work out the balances and suggested settlements.

No account or server is needed. Your group and expenses are saved locally in your browser.

## Features

- **Group management** — add, edit, and remove group members.
- **Flexible expense tracking** — record who contributed to each expense, including multiple contributors.
- **Fair splitting** — split equally or enter a custom share for each participant.
- **Clear settlements** — see each member’s balance and who should pay whom.
- **Personal and group reports** — generate individual bills and print or save bills and the full trip report as PDF.
- **Light and dark themes** — choose light, dark, or follow your system preference.
- **Private by design** — group and expense data stay in this browser’s local storage.
- **Responsive interface** — use it on desktop or mobile.

## Getting started

### Run locally

1. Download or clone this repository.
2. Open `index.html` in a modern browser.

For a local web server, run this from the project directory:

```bash
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

There is no build step, package installation, or framework required.

## How to use

1. Select **Get started** and add everyone in your group.
2. Continue to expenses and enter an expense description and amount.
3. Enter each person’s contribution. Contributions must add up to the expense total.
4. Choose the participants. Keep **Split equally** selected, or switch it off and enter each participant’s share. Shares must also add up to the total.
5. Add the expense and repeat for the rest of the group’s spending.
6. Select **Split Bills** to view balances, suggested payments, and individual bills.
7. Print or save individual bills or the full trip report as a PDF.

## Project structure

```text
.
├── index.html       # App structure and content
├── style.css        # Responsive layout, themes, and print styles
├── script.js        # Expense, member, and settlement logic
├── images/
│   └── profile.png  # Author profile image
└── README.md
```

## Data and privacy

Splitzy stores its group, expenses, and theme preference in the browser’s `localStorage`. This data is tied to the browser and device you use; it is not synced between devices. Clearing the browser’s site data will remove saved information. Use **New Group** when you want to clear the current group and start over.

## Built with

- HTML5
- CSS3
- Vanilla JavaScript

---

<div align="center">

Made with ❤️ by [Ritabrato Pani](https://github.com/rjkrishna29)

</div>
