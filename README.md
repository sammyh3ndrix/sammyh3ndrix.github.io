# Portfolio

My project portfolio: a carousel with one card per project. Live at https://sammyh3ndrix.github.io

## Adding or editing a project

Edit `projects.js`. Each entry is one card:

```js
{
  title: "Project name",
  category: "Security",
  description: "One or two sentences.",
  tech: ["Python", "Docker"],
  link: "https://github.com/sammyh3ndrix/repo",   // or "projects/my-project/" for its own page
}
```

## Run locally

```
python -m http.server 5173
```

Then open http://localhost:5173

## Before pushing JS or CSS changes

Raise the `?v=` number on the script and stylesheet links in every HTML file. Browsers keep old copies
for 10 minutes, so without it visitors can get a new page running old scripts.

## Staging

Push to the `staging` branch to see a change on the Linux lab first, at http://portfolio.localhost:8088.
Merge `staging` into `main` to publish it.
