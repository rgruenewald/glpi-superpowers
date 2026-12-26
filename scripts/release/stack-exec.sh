# Bind only stable services of this disposable Compose project after readiness.
# Lifecycle commands, diagnostics before binding and Mailpit stay on Compose.
source scripts/release/glpi-image.sh
image_id=${SUPERPOWERS_MATRIX_IMAGE:-}
stack_glpi_id=
stack_db_id=
register_stack() {
    if [[ -n ${SP_STACK_FD:-} ]]; then
        python3 scripts/ci_resources.py "$1" "$2"
    fi
}

stack_bind() {
    local service id
    for service in "${@:2}"; do
        id=$("$1" ps -q "$service") || return 1
        [[ $id =~ ^[0-9a-f]{64}$ ]] || { echo "Expected one running $service container" >&2; return 1; }
        case "$service" in
            glpi)
                if [[ -n $image_id ]]; then
                    [[ $("${stack_docker[@]}" inspect --format '{{.Image}}' "$id") == "$image_id" ]] || return 1
                fi
                stack_glpi_id=$id ;;
            db) stack_db_id=$id ;;
            *) return 1 ;;
        esac
    done
}

stack_bind_e2e() {
    stack_bind "$1" glpi db || return 1
    export SP_E2E_PROJECT="${COMPOSE_PROJECT_NAME:?}" SP_E2E_CONTEXT="${SUPERPOWERS_DOCKER_CONTEXT:?}"
    export SP_E2E_GLPI_ID="$stack_glpi_id" SP_E2E_DB_ID="$stack_db_id"
}

# Accept exactly the non-interactive forms used by our fixtures. No retries:
# a removed/replaced container must fail rather than replay a mutation.
stack_exec() {
    local id
    local -a options=()
    while [[ $1 == --user || $1 == -e ]]; do
        options+=("$1" "$2")
        shift 2
    done
    case "$1" in
        glpi) id=${stack_glpi_id:?GLPI not bound} ;;
        db) id=${stack_db_id:?database not bound} ;;
        *) return 1 ;;
    esac
    shift
    "${stack_docker[@]}" exec -i "${options[@]}" "$id" "$@"
}
