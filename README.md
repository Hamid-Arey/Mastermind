# Mastermind

**A little color. A lot of logic.**

![Mastermind game with an ivory board, colorful pegs, and a responsive control panel](assets/preview.png)

A browser-based take on the classic code-breaking game. Find the hidden sequence of four colors in ten guesses, using the feedback from each attempt to narrow down the possibilities.

Built with plain HTML, CSS, and JavaScript. No framework, build step, account, or backend required.

## Play locally

With [Node.js](https://nodejs.org/) 18 or newer installed:

```sh
npm start
```

Open **http://localhost:3000**. There are no dependencies to install.

## How to play

1. Fill four slots using the six available colors. Colors can repeat.
2. Submit your guess and read the feedback:
   - **Exact match:** a correct color in the correct position.
   - **Color match:** a correct color in a different position.
3. Use those clues to find the code before your ten attempts run out.

Feedback describes the whole guess; its markers do not correspond to individual slots. Each secret color is counted only once.

Use the mouse, touch controls, or keys **1–6** to choose colors. Press **Enter** to submit a completed guess. The in-game guide explains the rules whenever you need a refresher.

| Key | Action |
| --- | --- |
| `1`–`6` | Choose a color for the selected peg |
| `←` / `→` | Select a peg |
| `Backspace` / `Delete` | Remove a peg |
| `Enter` | Check your guess after choosing colors with the keyboard |
| `N` | Start a new game |
| `?` | Open the game guide |

Standard Tab and Enter controls work on buttons, too.

## Made to play anywhere

- Responsive board and controls for desktop and mobile.
- Keyboard controls, visible focus states, and optional color labels.
- Duplicate-aware scoring and clear guess history.
- Game progress, color-label preference, and statistics saved in your browser.
- Reduced-motion support and no external font or service dependencies.

## Development

```sh
npm test
```

The game rules live separately from the interface so scoring and repeated-color cases can be checked with Node's built-in test runner.

```text
index.html       Page structure
assets/          Favicon and project preview
src/styles.css   Visual design and responsive layouts
src/app.js       Interface, controls, and saved statistics
src/game.js      Game rules and feedback scoring
tests/           Game logic tests
scripts/serve.js Local development server
Mastermind.java  Original terminal version
```

## Share the project

The browser version is a static site. Publish the repository with GitHub Pages, or serve `index.html`, `src/`, and `assets/` with any static host. Keep their relative paths intact; no compilation or environment variables are needed.

For GitHub Pages, select the repository's branch and root folder in **Settings → Pages**.

## Original Java version

The original terminal game is included. With a JDK installed:

```sh
javac Mastermind.java
java Mastermind
```

Enter guesses using four color initials: `b`, `g`, `o`, `p`, `r`, or `y`.
