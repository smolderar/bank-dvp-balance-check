# Commits what the runner has produced so far.   bash networks/save.sh "message"
git add data/networks && git commit -q -m "$1" || exit 0
for i in 1 2 3 4 5; do git pull -q --rebase origin "$BRANCH" && git push -q origin "HEAD:$BRANCH" && exit 0; sleep 5; done
exit 1
