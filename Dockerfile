# Used for staging only; the live site is served by GitHub Pages.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY *.html *.css *.js me.jpg /usr/share/nginx/html/
COPY data /usr/share/nginx/html/data
