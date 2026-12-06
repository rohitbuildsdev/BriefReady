# Publish BriefReady on Cloudflare Pages Free

The browser-local edition deploys as a single static site. The host serves the app files over HTTPS. Each visitor’s browser handles request analysis and brief generation, so there is no application server to wake up after inactivity. This path uses the included `pages.dev` address, zero environment variables and zero API keys.

## Publish the build

1. Unzip the project. Use its included `dist` directory, or rebuild the project using the command in the README. Open `dist` and confirm that `index.html` is directly inside it.
2. Sign in to a free Cloudflare account. Open **Workers & Pages**, choose **Create application**, select the **Pages** flow, then choose **Get started** and **Drag and drop your files**.
3. Choose a unique project name and drop the **dist folder** into the uploader. Select **Deploy site** and finish the deployment. The dashboard displays your HTTPS production URL. [Direct Upload instructions](https://developers.cloudflare.com/pages/get-started/direct-upload/)
4. Open that URL in a private browser window to check that judges can access it. Try a sample request, answer a question, generate a brief and copy the execution prompt.
5. To publish an update, rebuild the project, open the same Pages project, choose **Create a new deployment**, select **Production** and upload the new `dist` folder. [Updating a Direct Upload project](https://developers.cloudflare.com/pages/get-started/direct-upload/)

If the site opens to a 404, inspect the upload. A common cause is uploading the entire source archive and placing `index.html` one folder below the deployment root.

## Free-plan terms

Verified on 6 December 2026. Cloudflare advertises free signup without a credit card. Static asset requests on Pages are free and unlimited. The account’s existing subscriptions, a separately purchased custom domain or optional metered services have their own prices. This deployment only requires Pages Free. [Pages signup](https://www.cloudflare.com/products/pages/) · [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/)

Dashboard drag-and-drop accepts up to 1,000 files. Each file may be at most 25 MiB. The Free plan allows 20,000 files per site when uploaded with Wrangler. The monthly 500-build quota applies to Cloudflare builds from Git. Direct Upload receives an already-built directory. [Upload limits](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Free plan limits](https://developers.cloudflare.com/pages/platform/limits/)
