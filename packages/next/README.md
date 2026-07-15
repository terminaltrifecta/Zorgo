# @zorgo/next

## Developing

### Prerequisites

- Linux or MacOS
- Access to the `zorgo` npm org
- other stuff

In order to publish changes to the package, run `pnpm init-env` from the package root. An npm window will open where you will create an **Automation** access token. This is how npm authorizes commands like `pnpm publish`.

You may set the expiration to whichever interval you wish to rotate tokens. Personally, I opt for 90 days, however you can choose shorter or longer to your discretion. Keep in mind that you will need to re-run `pnpm init-env` anytime your token expires.

Once you create your token, paste it into your terminal, and you should be set! You may need to restart your machine or terminal instance for the environment variable to work

## Usage

TBA