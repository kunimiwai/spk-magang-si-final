#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:4000/api}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

json_field() {
  node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s);let v=x;for(const k of process.argv[1].split("."))v=v?.[k];process.stdout.write(v==null?"":String(v));})' "$1"
}

post_json() {
  local token="$1" path="$2" body="$3"
  curl -fsS -H "Authorization: Bearer $token" -H "Content-Type: application/json" -d "$body" "$API_URL$path"
}

put_json() {
  local token="$1" path="$2" body="$3"
  curl -fsS -X PUT -H "Authorization: Bearer $token" -H "Content-Type: application/json" -d "$body" "$API_URL$path"
}

get_json() {
  curl -fsS -H "Authorization: Bearer $1" "$API_URL$2"
}

login_token() {
  echo "Smoke check: login $1" >&2
  curl -fsS -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"$2\"}" "$API_URL/auth/login" |
    node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).accessToken))'
}

ADMIN_TOKEN="$(login_token "$BOOTSTRAP_ADMIN_EMAIL" "$BOOTSTRAP_ADMIN_PASSWORD")"

# Create one student and one DPM without importing any demo identities.
echo "Smoke check: create student account" >&2
STUDENT_EMAIL="ci-student@example.invalid"
STUDENT_PASSWORD="ci-student-password-2026"
STUDENT_JSON="$(post_json "$ADMIN_TOKEN" "/users" "{\"name\":\"CI Student\",\"email\":\"$STUDENT_EMAIL\",\"password\":\"$STUDENT_PASSWORD\",\"role\":\"MAHASISWA\",\"nim\":\"2026000001\",\"interest\":\"DTA\",\"entryYear\":2026}")"
STUDENT_ID="$(json_field id <<<"$STUDENT_JSON")"
test -n "$STUDENT_ID"
STUDENT_TOKEN="$(login_token "$STUDENT_EMAIL" "$STUDENT_PASSWORD")"

echo "Smoke check: create unrelated student account" >&2
OTHER_STUDENT_EMAIL="ci-other-student@example.invalid"
OTHER_STUDENT_PASSWORD="ci-other-student-password-2026"
OTHER_STUDENT_JSON="$(post_json "$ADMIN_TOKEN" "/users" "{\\"name\\":\\"CI Other Student\\",\\"email\\":\\"$OTHER_STUDENT_EMAIL\\",\\"password\\":\\"$OTHER_STUDENT_PASSWORD\\",\\"role\\":\\"MAHASISWA\\",\\"nim\\":\\"2026000002\\",\\"interest\\":\\"PSI\\",\\"entryYear\\":2026}")"
OTHER_STUDENT_ID="$(json_field id <<<"$OTHER_STUDENT_JSON")"
test -n "$OTHER_STUDENT_ID"
OTHER_STUDENT_TOKEN="$(login_token "$OTHER_STUDENT_EMAIL" "$OTHER_STUDENT_PASSWORD")"

echo "Smoke check: create DPM account" >&2
DPM_EMAIL="ci-dpm@example.invalid"
DPM_PASSWORD="ci-dpm-password-2026"
DPM_JSON="$(post_json "$ADMIN_TOKEN" "/users" "{\"name\":\"CI DPM\",\"email\":\"$DPM_EMAIL\",\"password\":\"$DPM_PASSWORD\",\"role\":\"DPM\"}")"
DPM_ID="$(json_field id <<<"$DPM_JSON")"
test -n "$DPM_ID"
DPM_TOKEN="$(login_token "$DPM_EMAIL" "$DPM_PASSWORD")"

echo "Smoke check: create unrelated DPM account" >&2
OTHER_DPM_EMAIL="ci-other-dpm@example.invalid"
OTHER_DPM_PASSWORD="ci-other-dpm-password-2026"
OTHER_DPM_JSON="$(post_json "$ADMIN_TOKEN" "/users" "{\\"name\\":\\"CI Other DPM\\",\\"email\\":\\"$OTHER_DPM_EMAIL\\",\\"password\\":\\"$OTHER_DPM_PASSWORD\\",\\"role\\":\\"DPM\\"}")"
OTHER_DPM_ID="$(json_field id <<<"$OTHER_DPM_JSON")"
test -n "$OTHER_DPM_ID"
OTHER_DPM_TOKEN="$(login_token "$OTHER_DPM_EMAIL" "$OTHER_DPM_PASSWORD")"

echo "Smoke check: save student grades" >&2
# Save the student's A/B grade points; the relevant score must be 87.50.
PROFILE_JSON="$(put_json "$STUDENT_TOKEN" "/students/me" "{\"interest\":\"DTA\",\"relevantGrades\":{\"Pemodelan Data\":4,\"Artificial Intelijen & Sistem Data\":3}}")"
test "$(json_field relevantGrade <<<"$PROFILE_JSON")" = "87.5"

echo "Smoke check: create partners and trigger K-Means" >&2
# Five distinct partners trigger the real K-Means service and provide SAW alternatives.
for i in 1 2 3 4 5; do
  case "$i" in
    1) dta=90; psi=10; sia=20 ;;
    2) dta=80; psi=20; sia=30 ;;
    3) dta=20; psi=90; sia=10 ;;
    4) dta=30; psi=80; sia=20 ;;
    5) dta=10; psi=20; sia=90 ;;
  esac
  post_json "$ADMIN_TOKEN" "/partners" "{\"name\":\"CI Partner $i\",\"category\":\"Instansi uji\",\"address\":\"Palembang\",\"distanceKm\":$((i+2)),\"minimumGrade\":70,\"availability\":\"TERSEDIA\",\"verification\":\"RESMI\",\"sourceDescription\":\"Data sintetis khusus CI\",\"scoreDta\":$dta,\"scorePsi\":$psi,\"scoreSia\":$sia}" >/dev/null
done

CLUSTER_JSON="$(get_json "$ADMIN_TOKEN" "/analysis/kmeans/latest")"
node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s);if(!x||x.assignments?.length!==5||!x.run?.parameters?.evaluation?.length)process.exit(1)})' <<<"$CLUSTER_JSON"

echo "Smoke check: calculate personal SAW recommendations" >&2
RECOMMENDATION_JSON="$(get_json "$STUDENT_TOKEN" "/recommendations/me")"
node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s);if(x.relevantGrade!==87.5||x.items?.length!==5||!x.items[0].partner?.id)process.exit(1)})' <<<"$RECOMMENDATION_JSON"
PARTNER_ID="$(json_field items.0.partner.id <<<"$RECOMMENDATION_JSON")"

ALL_SAW_JSON="$(post_json "$ADMIN_TOKEN" "/recommendations/run-all" "{}")"
node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s);if(x.total!==1||x.results?.[0]?.result?.items?.length!==5)process.exit(1)})' <<<"$ALL_SAW_JSON"

echo "Smoke check: documents and application workflow" >&2
# Exercise private transcript/proposal storage and the complete application state machine.
printf '%%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%%%EOF\n' > "$TMP_DIR/document.pdf"
curl -fsS -H "Authorization: Bearer $STUDENT_TOKEN" -F "file=@$TMP_DIR/document.pdf;type=application/pdf" \
  "$API_URL/students/me/transcript" >/dev/null
PROFILE_ID="$(json_field id <<<"$(get_json "$STUDENT_TOKEN" "/students/me")")"

APPLICATION_JSON="$(post_json "$STUDENT_TOKEN" "/applications" "{\"partnerId\":\"$PARTNER_ID\"}")"
APPLICATION_ID="$(json_field id <<<"$APPLICATION_JSON")"
test -n "$APPLICATION_ID"

curl -fsS -H "Authorization: Bearer $STUDENT_TOKEN" -F "file=@$TMP_DIR/document.pdf;type=application/pdf" \
  "$API_URL/applications/$APPLICATION_ID/proposal" >/dev/null
post_json "$ADMIN_TOKEN" "/applications/$APPLICATION_ID/review" '{"status":"LENGKAP"}' >/dev/null
post_json "$ADMIN_TOKEN" "/applications/$APPLICATION_ID/forward" '{}' >/dev/null
post_json "$ADMIN_TOKEN" "/applications/$APPLICATION_ID/partner-decision" '{"decision":"DITERIMA"}' >/dev/null
post_json "$ADMIN_TOKEN" "/applications/$APPLICATION_ID/assign-dpm" "{\"dpmUserId\":\"$DPM_ID\"}" >/dev/null
post_json "$DPM_TOKEN" "/applications/$APPLICATION_ID/guidance-notes" '{"note":"Catatan bimbingan CI."}' >/dev/null

STUDENT_APPLICATIONS="$(get_json "$STUDENT_TOKEN" "/applications")"
node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s);if(x.length!==1||x[0].status!=="DITERIMA"||x[0].notes?.[0]?.note!=="Catatan bimbingan CI.")process.exit(1)})' <<<"$STUDENT_APPLICATIONS"
DPM_APPLICATIONS="$(get_json "$DPM_TOKEN" "/applications")"
node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s);if(x.length!==1||x[0].dpm?.name!=="CI DPM")process.exit(1)})' <<<"$DPM_APPLICATIONS"

# Both authorized parties can retrieve the proposal; only Admin/student can retrieve the transcript.
for token in "$STUDENT_TOKEN" "$DPM_TOKEN" "$ADMIN_TOKEN"; do
  curl -fsS -H "Authorization: Bearer $token" "$API_URL/applications/$APPLICATION_ID/proposal" -o "$TMP_DIR/downloaded-proposal.pdf"
  head -c 5 "$TMP_DIR/downloaded-proposal.pdf" | grep -q '%PDF-'
done

# Inline previews are restricted to authenticated users with the same document permissions.
for role_token in "$STUDENT_TOKEN" "$DPM_TOKEN" "$ADMIN_TOKEN"; do
  curl -fsS -D "$TMP_DIR/preview-headers.txt" -H "Authorization: Bearer $role_token" "$API_URL/applications/$APPLICATION_ID/proposal/preview" -o "$TMP_DIR/preview-proposal.pdf"
  grep -qi "content-disposition: inline" "$TMP_DIR/preview-headers.txt"
  head -c 5 "$TMP_DIR/preview-proposal.pdf" | grep -q "%PDF-"
done
curl -fsS -H "Authorization: Bearer $ADMIN_TOKEN" "$API_URL/students/$PROFILE_ID/transcript" -o "$TMP_DIR/downloaded-transcript.pdf"
head -c 5 "$TMP_DIR/downloaded-transcript.pdf" | grep -q '%PDF-'

curl -fsS -D "$TMP_DIR/transcript-headers.txt" -H "Authorization: Bearer $STUDENT_TOKEN" "$API_URL/students/me/transcript/preview" -o "$TMP_DIR/preview-transcript.pdf"
grep -qi "content-disposition: inline" "$TMP_DIR/transcript-headers.txt"
head -c 5 "$TMP_DIR/preview-transcript.pdf" | grep -q "%PDF-"

# Confirm role boundaries at the API, not only in the navigation.
status="$(curl -sS -o "$TMP_DIR/forbidden.json" -w '%{http_code}' -H "Authorization: Bearer $STUDENT_TOKEN" "$API_URL/users")"
test "$status" = "403"
status="$(curl -sS -o "$TMP_DIR/forbidden.json" -w '%{http_code}' -H "Authorization: Bearer $DPM_TOKEN" "$API_URL/partners" -X POST -H "Content-Type: application/json" -d '{}')"
test "$status" = "403"
status="$(curl -sS -o "$TMP_DIR/forbidden.json" -w '%{http_code}' -H "Authorization: Bearer $DPM_TOKEN" "$API_URL/students/$PROFILE_ID/transcript")"
test "$status" = "403"

# Verify object-level ownership: another student and another DPM cannot access this case.
status="$(curl -sS -o "$TMP_DIR/forbidden.json" -w '%{http_code}' -H "Authorization: Bearer $OTHER_STUDENT_TOKEN" "$API_URL/applications/$APPLICATION_ID/proposal")"
test "$status" = "403"
status="$(curl -sS -o "$TMP_DIR/forbidden.json" -w '%{http_code}' -H "Authorization: Bearer $OTHER_STUDENT_TOKEN" "$API_URL/applications/$APPLICATION_ID/proposal/preview")"
test "$status" = "403"
status="$(curl -sS -o "$TMP_DIR/forbidden.json" -w '%{http_code}' -H "Authorization: Bearer $OTHER_DPM_TOKEN" "$API_URL/applications/$APPLICATION_ID/proposal")"
test "$status" = "403"
status="$(curl -sS -o "$TMP_DIR/forbidden.json" -w '%{http_code}' -H "Authorization: Bearer $OTHER_DPM_TOKEN" -H "Content-Type: application/json" -d '{"note":"Percobaan akses lintas DPM"}' "$API_URL/applications/$APPLICATION_ID/guidance-notes")"
test "$status" = "403"
OTHER_DPM_APPLICATIONS="$(get_json "$OTHER_DPM_TOKEN" "/applications")"
node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s);if(x.length!==0)process.exit(1)})' <<<"$OTHER_DPM_APPLICATIONS"

echo "Full API workflow smoke test passed: accounts, grades, K-Means, SAW, applications, private documents, role boundaries, and record ownership."
