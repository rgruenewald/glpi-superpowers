# Build exactly once per matrix. Docker can reuse layers, never a prior verdict.
build_glpi_image() {
    local key file="$SUPERPOWERS_EVIDENCE_DIR/glpi.iid"
    local -a builder=(build)
    key=$(python3 scripts/release/glpi-image.py "$GLPI_PRIMARY" "$GLPI_PRIMARY_SHA256")
    if docker --context "$context" buildx version >/dev/null 2>&1; then
        builder=(buildx build --load)
    fi
    BUILDKIT_PROGRESS=plain docker --context "$context" "${builder[@]}" --target matrix --iidfile "$file" \
        --build-arg "GLPI_VERSION=$GLPI_PRIMARY" --build-arg "GLPI_SHA256=$GLPI_PRIMARY_SHA256" \
        --label "local.superpowers.inputs=$key" docker/glpi 2>&1 | python3 scripts/ci-timing.py build-cache glpi-image
    [[ $(<"$file") =~ ^sha256:[a-f0-9]{64}$ ]]
}

# Match the development stacks: only poll faster during startup, and only
# where both the Compose client and the daemon support start_interval.
fast_healthchecks() {
    local compose engine
    compose=$("${stack_docker[@]}" compose version --short 2>/dev/null) || return 1
    [[ $compose =~ ^v?([0-9]+)\.([0-9]+) ]] || return 1
    (( BASH_REMATCH[1] > 2 || (BASH_REMATCH[1] == 2 && BASH_REMATCH[2] >= 25) )) || return 1
    engine=$("${stack_docker[@]}" version --format '{{.Server.Version}}' 2>/dev/null) || return 1
    [[ $engine =~ ^([0-9]+)\. ]] && (( BASH_REMATCH[1] >= 25 ))
}

# Add this override only to the matrix's disposable Compose models.
use_glpi_image() {
    local key actual
    [[ $image_id =~ ^sha256:[a-f0-9]{64}$ ]] || return 1
    key=$(python3 scripts/release/glpi-image.py "$RELEASE_GLPI_VERSION" "$RELEASE_GLPI_SHA256")
    actual=$("${stack_docker[@]}" image inspect --format '{{.Id}} {{index .Config.Labels "local.superpowers.inputs"}}' "$image_id")
    [[ $actual == "$image_id $key" ]] || { echo 'GLPI build inputs changed' >&2; return 1; }
    printf 'services:\n  glpi:\n    image: "%s"\n    pull_policy: never\n' "$image_id" >"$1" || return 1
    if fast_healthchecks; then
        cat >>"$1" <<'YAML'
    healthcheck:
      start_period: 60s
      start_interval: 1s
  db:
    healthcheck:
      start_period: 10s
      start_interval: 1s
YAML
    fi
}
