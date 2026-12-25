# Optional private /16 reserved by the caller for disposable CI networks.
# Give each concurrent stack a /28. Docker rejects collisions; never prune peers.
if [[ -n ${SUPERPOWERS_CI_NETWORK_PREFIX:-} ]]; then
    prefix=$SUPERPOWERS_CI_NETWORK_PREFIX
    [[ $prefix =~ ^10[.]([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$ ]] || {
        echo 'Expected SUPERPOWERS_CI_NETWORK_PREFIX=10.N (0 to 255)' >&2
        exit 2
    }
    export RELEASE_CI_SUBNET="$prefix.$(( ($$ / 16) % 256 )).$(( ($$ % 16) * 16 ))/28"
else
    unset RELEASE_CI_SUBNET
fi
