# Ihatid

An Angular-based email automation platform for managing, personalizing, and scheduling Guarantee Letter (GL) requests through the Gmail API.

## Development server

Install dependencies with `npm install`, then start the local development server with:

```bash
npm start
```

Open `http://localhost:4200/` in your browser. The application reloads when source files change.

## Build

Run `npm run build` to create a production build in `dist/`.

## Tests

Run `npm test` to execute the unit tests.

## Additional resources

For Angular CLI documentation, see the [Angular CLI overview and command reference](https://angular.dev/tools/cli).

## Deploy to GitHub Pages

The GitHub Actions workflow deploys the app to `https://jahcalcetas.github.io/iHatid/` whenever changes are pushed to `main`. In the repository's **Settings → Pages**, set the build and deployment source to **GitHub Actions**. You can also start a deployment manually from the **Actions** tab.

The workflow builds with the `/iHatid/` base path and publishes a `404.html` fallback for Angular routes.
