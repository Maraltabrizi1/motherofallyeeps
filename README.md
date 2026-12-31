# Mother of All Yeeps

[Visit the site](https://motherofallyeeps.com/) · [Open the fridge](https://motherofallyeeps.com/#fridge) · [Mother’s desk](https://motherofallyeeps.com/#post)

## Fan submissions

[Submit to Mother’s Fridge](https://motherofallyeeps.com/#submit) accepts artwork and game pictures. Choose a category, add a short caption and optionally a Yeeps nickname. Leave out personal details, real people and chat. A parent or guardian should submit for players under 13.

## Review submissions

Open [Mother’s desk](https://motherofallyeeps.com/#post), select **Review submissions** and sign in to Vercel with the authorized account. Select a picture to inspect it at full size. Check the image and edit the caption, nickname and category before selecting **Approve & pin**. Confirm the public post, then refresh the fridge after a few seconds. **Reject** deletes the private submission. **On the fridge** lets you remove approved fan pictures.

Pending pictures and captions expire after 30 days. Keep Vercel Authentication enabled and keep project access private. Do not create share links for the protected review deployment or grant fan requests for access. Fans only need the public submission link.

## Pin a new picture directly

1. Open **Mother’s desk** and expand **Post your own picture via GitHub**. Pick a category and an image, then enter the caption.
2. Select **Save a clean copy**. This creates a smaller image on your device with the embedded location data removed.
3. Select **Upload on GitHub** and sign in as the repository owner. Choose the newly saved copy and select **Commit changes** on the main branch. The photo appears after GitHub Pages finishes rebuilding.

The site and repository are public. Only share work you have permission to post. Check screenshots and photos for names, addresses, school logos and faces. Deleting a picture from the fridge leaves the file in Git history.

## Upload several prepared images

For images that are already safe to share, choose [Yeeps artwork](https://github.com/Maraltabrizi1/motherofallyeeps/upload/main/pins/art), [custom reskins](https://github.com/Maraltabrizi1/motherofallyeeps/upload/main/pins/reskins), [IRL art](https://github.com/Maraltabrizi1/motherofallyeeps/upload/main/pins/irl) or [family pictures](https://github.com/Maraltabrizi1/motherofallyeeps/upload/main/pins/family). Use descriptive file names. JPEG, PNG, WebP and AVIF are supported. Rename a file to change its caption, or delete it to unpin it.

GitHub Pages builds gallery.json from the image folders using Jekyll. Keep branch deployment set to main at the repository root. Moving pictures is local to each visitor. Use arrow keys on focused pictures to move them, Enter to inspect and Escape to return. The top handle opens the secret sticker collection.

## Hosting

GitHub Pages serves the public website. The source in `_fridge` is excluded from Pages. The separate Vercel project `motherofallyeeps-fridge` connects to a private Blob store. Changes to backend source require a separate deployment. The production deployment serves only the fan API (`api/fridge.js`). The Vercel Authentication protected preview serves the dashboard and `api/review.js` at its assigned deployment URL. Both use `common.js` and `package.json`. Keep review disabled on production and update the review link in the site if the protected deployment changes. Never commit storage credentials or fan uploads to Git.

This independent fan site uses MotherOfAllYeeps channel art. It is not affiliated with the developers of Yeeps.
