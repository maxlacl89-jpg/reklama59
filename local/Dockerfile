FROM nginx:1.28-alpine
COPY --chmod=0644 local/nginx.conf /etc/nginx/templates/default.conf.template
COPY --chmod=0755 local/client/ /srv/client/
COPY --chmod=0755 app/public/ /srv/media/
