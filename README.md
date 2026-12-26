# Ink & Memories

A small, warm-toned photo journal. Visitors can view posts, swipe through photo groups, like posts and comment. Only your Supabase account can publish, edit or delete posts.

## Files
- `index.html` — page structure
- `styles.css` — beige, paper and brown styling
- `app.js` — posts, carousel, likes, comments and owner login
- `config.example.js` — Supabase connection settings template
- `schema.sql` — database tables, security policies and photo storage bucket

## Setup (we can do this together, one step at a time)

1. Create a free project at https://supabase.com/.
2. In Supabase, open **Project Settings → API**. Copy the Project URL and anon/public key.
3. Rename `config.example.js` to `config.js`. Paste those two values into it. Do not use the `service_role` key.
4. In Supabase, open **Authentication → Users** and create your owner account using your email and a strong password. Confirm the email if prompted.
5. Copy that user's UUID from the Users page.
6. Open `schema.sql`. Replace every occurrence of `YOUR-OWNER-USER-UUID` with the UUID you copied. Run the SQL in **SQL Editor → New query**.
7. In `config.js`, add this line with the same email used for the owner account:
   `window.ADMIN_EMAIL = "your-email@example.com";`
8. Test the site locally, then publish the folder using GitHub Pages.

## Publish with GitHub Pages
1. Create a GitHub repository named `ink-and-memories`.
2. Upload `index.html`, `styles.css`, `app.js`, `config.js` and the other files.
3. Open repository **Settings → Pages**.
4. Under Build and deployment, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
5. Wait for GitHub Pages to publish your site.

## Notes
- The site is public: anyone with the link can view, like and comment. Only your owner account can publish/edit/delete.
- Likes are remembered per browser/device. Visitors do not need accounts.
- The public anon key is designed to be used in a website. Never expose a Supabase `service_role` key.
- This starter does not include comment moderation or spam protection. Since comments are public, add moderation/rate-limiting before sharing widely.
