# shaiqin.si

Portfolio of Md Shaiqin Mumtaz, AI full-stack engineer. Live at [shaiqin.si](https://shaiqin.si).

Plain HTML, CSS and JavaScript, hosted on GitHub Pages. There is no build step.

## Structure

| Path | What it is |
|---|---|
| `index.html` | Home page |
| `projects.html` | All projects |
| `project.html` | Redirect from the old projects address |
| `css/style.css` | All styles |
| `js/app.js` | Posters, contact letter, menu and scroll effects |
| `js/build-intro.js` | Opening animation |
| `assets/` | Images and resume |
| `old-version/` | Previous portfolio |
| `CNAME` | Custom domain. Keep it at the top level |

## Run locally

Open the folder with any static server, for example:

```
python -m http.server 8000
```

Then visit `http://localhost:8000`. Add `?build=off` to skip the opening animation or `?build=on` to play it.

## Common edits

- **Resume:** replace `assets/Shaiqin_Resume.pdf` and keep the file name.
- **New project:** copy a `<article class="case">` block in `projects.html`.
- **Intro length:** `SECONDS` in `js/build-intro.js`.
- **Contact form:** messages go through Web3Forms. The access key is in `index.html`.
