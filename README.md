# Simulated-Player-MCBE-Addon
My very own addon that allows you to create simulated players, control them, and even have an AI Brain in them (credits to the owner of AI Players Addon I modified it to be able to use Simulated Players.))

## Source and releases

The `Simulated Player BP` and `Simulated Player RP` directories contain the unpacked addon source. When either pack changes on `main`, GitHub Actions increments the patch version in both manifests, packages both directories into a `.mcaddon`, commits the version update, and publishes a GitHub release with the package attached.

Use the **Check addon** workflow in the Actions tab to manually validate the manifests, JavaScript syntax, and package format without publishing a release. It also runs automatically for pull requests and pushes that change either pack.
