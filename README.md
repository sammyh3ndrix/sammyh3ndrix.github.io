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
