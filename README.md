# World Studio website (with free AI) - Netlify version

Files: index.html (the site), netlify/functions/generate.js (AI backend, Google Gemini free tier), netlify.toml (settings).

Deploy free on Netlify:
1. Get a free key at aistudio.google.com/apikey (do NOT link a billing account).
2. Put these files in a GitHub repo, then in Netlify choose Add new site > Import an existing project > GitHub.
3. Leave the build settings as they are and click Deploy.
4. In Netlify: Site configuration > Environment variables > Add a variable. Key: GEMINI_API_KEY, Value: your key. Then Deploys > Trigger deploy > Deploy site.
5. Open your site and test "Make it with AI". Edit contact details in index.html.

Good to know:
- Free usage has rate limits; busy times may show an error.
- On the free tier Google may use prompts to improve its products, so customers should not enter private info.
- Google's free tier is not allowed for apps used by people in the EEA, Switzerland or the UK.
- Never put the key inside index.html.
