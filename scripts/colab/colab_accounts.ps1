param(
    [Parameter(Position = 0)]
    [ValidateSet("list", "save", "use", "status")]
    [string]$Action = "status",

    [Parameter(Position = 1)]
    [string]$ProfileName = "account1"
)

$py = "C:\Users\prime\AppData\Roaming\uv\tools\google-colab-cli\Scripts\python.exe"

switch ($Action) {
    "status" {
        & colab whoami
    }
    "list" {
        & $py -c @"
import keyring, json
for name in ('account1', 'account2', 'account3'):
    tok = keyring.get_password('google-colab-cli-profiles', name)
    if tok:
        print(f'  [saved] {name} (len={len(tok)})')
"@
    }
    "save" {
        & $py -c @"
import keyring
tok = keyring.get_password('google-colab-cli', 'oauth_token')
assert tok, 'No active colab-cli token found to save.'
keyring.set_password('google-colab-cli-profiles', '$ProfileName', tok)
print('Saved active token as profile: $ProfileName')
"@
    }
    "use" {
        & $py -c @"
import keyring
tok = keyring.get_password('google-colab-cli-profiles', '$ProfileName')
assert tok, 'Profile $ProfileName not found in Windows Credential Manager.'
keyring.set_password('google-colab-cli', 'oauth_token', tok)
print('Switched active colab-cli account to: $ProfileName')
"@
        & colab whoami
    }
}
