# @zorgo/next

## Developing

### Prerequisites

- Linux or MacOS
- GitHub account with access to our repo
- other stuff

In order to publish changes to the package, run `pnpm init-env`  from the package root. A GitHub window will open where you will create a *CLASSIC* personal access token. This is pretty much how GitHub authorizes commands like `pnpm publish` .

Once you're in the Tokens (classic) tab in the window that opens, create a new token with scope for **write:packages**. This will automatically add scope for **repo** which is expected.

You may set the expiration to whichever interval you wish to rotate tokens. Personally, I opt for 90 days, however you can choose shorter or longer to your discretion. Keep in mind that you will need to re-run `pnpm init-env`  anytime your token expires.

Before you create the token, set the **Note** at the top of the page. This should be a short internal memo that says who you are, and that it is for package publishing.

Once you create your token, paste it into your terminal, and you should be set! You may need to restart your machine or terminal instance for the environment variable to work

## Usage

TBA