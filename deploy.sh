#!/bin/bash
rsync -avP $(pwd)/ elliott@167.99.158.175:/var/www/heavy-mellow.bellkiosk.website/ --exclude={'.DS_Store','.vscode','.nova','deploy.sh','_archive','*.mp4','.gitignore','.git','**/.git','.claude'} --chmod=Du=rwx,Dgo=rx,Fu=rw,Fog=r --delete
