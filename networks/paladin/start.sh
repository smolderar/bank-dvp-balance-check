# Starts Paladin's own three-node development network (kind + helm), as its installation page describes.
set -e
VERSION=1.0.1-rc.2
cd "$(dirname "$0")"
curl -sSfL -o /tmp/paladin-kind.yaml https://raw.githubusercontent.com/LFDT-Paladin/paladin/v$VERSION/operator/paladin-kind.yaml
kind create cluster --name paladin --config /tmp/paladin-kind.yaml
kubectl wait --for=condition=Ready nodes --all --timeout=300s
helm repo add paladin https://LFDT-Paladin.github.io/paladin --force-update
helm repo add jetstack https://charts.jetstack.io --force-update
helm upgrade --install paladin-crds paladin/paladin-operator-crd --version $VERSION
helm install cert-manager --namespace cert-manager --version v1.16.1 jetstack/cert-manager --create-namespace --set crds.enabled=true
kubectl wait --for=condition=Ready pods --all -n cert-manager --timeout=300s
helm upgrade --install paladin paladin/paladin-operator -n paladin --create-namespace --set besuNodeCount=1 --version $VERSION --wait --timeout 15m
for i in $(seq 1 90); do
  n=$(kubectl get scd -n paladin --no-headers 2>/dev/null | grep -vc Success || true); m=$(kubectl get scd -n paladin --no-headers 2>/dev/null | wc -l)
  r=$(kubectl get reg -n paladin --no-headers 2>/dev/null | awk '$2>0' | wc -l)
  [ "$m" -gt 10 ] && [ "$n" -eq 0 ] && [ "$r" -ge 3 ] && break; sleep 10
done
kubectl get pods,scd,reg -n paladin
mkdir -p abis && curl -sSfL https://github.com/LFDT-Paladin/paladin/releases/download/v$VERSION/abis.tar.gz | tar xz -C abis && ls abis | head
kubectl get pods -n paladin -o jsonpath='{range .items[*].spec.containers[*]}{.image}{"\n"}{end}' | sort -u
