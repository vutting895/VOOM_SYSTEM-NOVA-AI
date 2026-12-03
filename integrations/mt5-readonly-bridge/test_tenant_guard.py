"""Static contract tests for the tenant-isolated, read-only Windows MT5 bridge.

These tests intentionally do not import MetaTrader5 or connect to a terminal.
"""
import ast
import re
import unittest
from pathlib import Path

BRIDGE_PATH = Path(__file__).with_name("bridge.py")
SOURCE = BRIDGE_PATH.read_text(encoding="utf-8")
TREE = ast.parse(SOURCE, filename=str(BRIDGE_PATH))
LAUNCHER = Path(__file__).with_name("run-bridge.ps1").read_text(encoding="utf-8")
RELAY_CLIENT = Path(__file__).with_name("bridge_relay_client.py").read_text(encoding="utf-8")
STAGING_LAUNCHER = Path(__file__).with_name("run-bridge-staging.ps1").read_text(encoding="utf-8")
STAGING_PROVISIONER = (Path(__file__).parents[2] / "tools" / "windows" / "provision-mt5-relay-route-staging.ps1").read_text(encoding="utf-8")
BOOTSTRAP = (Path(__file__).parents[2] / "tools" / "windows" / "run-bridge-from-git.ps1").read_text(encoding="utf-8")
STAGING_CREDENTIALS = (Path(__file__).parents[2] / "tools" / "windows" / "new-staging-bridge-credentials.ps1").read_text(encoding="utf-8")


def called_name(node):
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute):
        return node.attr
    return ""


def function_nodes():
    return {node.name: node for node in TREE.body if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))}


def has_call(function, name, expected_args=None):
    for node in ast.walk(function):
        if isinstance(node, ast.Call) and called_name(node.func) == name:
            if expected_args is None:
                return True
            names = [arg.id if isinstance(arg, ast.Name) else None for arg in node.args]
            if names[:len(expected_args)] == expected_args:
                return True
    return False


class TenantGuardContractTests(unittest.TestCase):
    def test_tenant_id_is_read_from_environment(self):
        self.assertIn('os.environ.get("MT5_TENANT_ID", "")', SOURCE)

    def test_tenant_guard_uses_constant_time_comparison(self):
        functions = function_nodes()
        guard = functions["require_token"]
        self.assertTrue(has_call(guard, "compare_digest", ["tenant_id", "TENANT_ID"]))
        self.assertRegex(SOURCE, r"MT5_TENANT_ID")
        self.assertRegex(SOURCE, r"status_code\s*=\s*503")
        self.assertRegex(SOURCE, r"status_code\s*=\s*403")
        self.assertRegex(SOURCE, r"status_code\s*=\s*401")

    def test_missing_or_invalid_bearer_is_rejected_before_tenant_mismatch(self):
        guard_start = SOURCE.index("def require_token(")
        guard_end = SOURCE.index("def initialize_mt5", guard_start)
        guard_source = SOURCE[guard_start:guard_end]
        self.assertLess(guard_source.index("if not authorization"), guard_source.index("if not tenant_id"))
        self.assertLess(guard_source.index("hmac.compare_digest(supplied, BRIDGE_TOKEN)"), guard_source.index("if not tenant_id"))
        self.assertIn('status_code=401, detail="Missing bearer token"', guard_source)
        self.assertIn('status_code=401, detail="Invalid bearer token"', guard_source)
        self.assertIn('status_code=403, detail="Bridge tenant mismatch"', guard_source)

    def test_every_private_read_endpoint_checks_bearer_and_tenant(self):
        functions = function_nodes()
        for name in ("health", "account_summary", "symbols", "quotes", "history"):
            with self.subTest(endpoint=name):
                function = functions[name]
                args = {arg.arg for arg in function.args.args + function.args.kwonlyargs}
                self.assertIn("authorization", args)
                self.assertIn("tenant_id", args)
                self.assertTrue(has_call(function, "require_token", ["authorization", "tenant_id"]))

    def test_demo_broker_identity_must_come_from_account_server(self):
        self.assertIn('"exness" not in server_name.lower()', SOURCE)
        self.assertNotIn('company_name = str(getattr(terminal, "company"', SOURCE)

    def test_history_uses_mt5_session_bar_boundary_not_utc_epoch_rounding(self):
        history = function_nodes()["history"]
        self.assertTrue(has_call(history, "copy_rates_from_pos"))
        self.assertIn("current_bar_open", ast.unparse(history))
        self.assertNotIn("% interval_seconds", ast.unparse(history))
        self.assertNotIn("closed_end_epoch", ast.unparse(history))

    def test_history_endpoint_is_tenant_guarded_and_uses_validated_serializer(self):
        history = function_nodes()["history"]
        args = {arg.arg for arg in history.args.args + history.args.kwonlyargs}
        self.assertIn("authorization", args)
        self.assertIn("tenant_id", args)
        self.assertTrue(has_call(history, "require_token", ["authorization", "tenant_id"]))
        self.assertTrue(has_call(history, "serialize_history_rates"))
        self.assertIn('"/api/history"', SOURCE)

    def test_tenant_header_is_allowed_by_cors(self):
        self.assertIn('"X-VOOM-TENANT-ID"', SOURCE)
        self.assertRegex(SOURCE, r"allow_methods\s*=\s*\[\s*['\"]GET['\"],\s*['\"]OPTIONS['\"]")

    def test_read_only_middleware_rejects_mutating_methods_and_order_paths(self):
        self.assertIn('request.method not in {"GET", "OPTIONS"}', SOURCE)
        self.assertRegex(SOURCE, r"orders\?\|trades\?\|execute\|withdraw\|transfer")

    def test_no_order_submission_endpoint_is_registered(self):
        registered_paths = []
        for node in TREE.body:
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for decorator in node.decorator_list:
                if isinstance(decorator, ast.Call) and called_name(decorator.func) in {"get", "post", "put", "patch", "delete"}:
                    if decorator.args and isinstance(decorator.args[0], ast.Constant) and isinstance(decorator.args[0].value, str):
                        registered_paths.append(decorator.args[0].value)
        self.assertFalse(any(re.search(r"/(orders?|trades?|execute|withdraw|transfer)(/|$)", p, re.I) for p in registered_paths))

    def test_launcher_uses_the_documented_isolated_virtual_environment(self):
        self.assertIn("Join-Path $env:LOCALAPPDATA 'VOOM_SYSTEM\\secrets'", LAUNCHER)
        self.assertIn("MT5_BRIDGE_SECRETS_DIR", LAUNCHER)
        self.assertIn('MT5_BRIDGE_SECRETS_DIR', RELAY_CLIENT)
        self.assertNotIn('secret_root = secret_root / "staging"', RELAY_CLIENT)
        self.assertIn("'.venv\\Scripts\\python.exe'", LAUNCHER)
        self.assertIn("& $python bridge_relay_client.py", LAUNCHER)
        self.assertNotIn("cloudflared", LAUNCHER.lower())
        self.assertNotIn("voom.ai", LAUNCHER.lower())
        self.assertNotIn("C:\\Users\\Administrator\\AppData\\Local\\Programs\\Python\\Python311\\python.exe", LAUNCHER)
        self.assertIn("MT5_BRIDGE_ENVIRONMENT = 'production'", LAUNCHER)

    def test_outbound_relay_uses_stable_workers_dev_and_no_custom_domain(self):
        self.assertIn('"production": "wss://voom-mt5-bridge-relay.suwapat787.workers.dev/connect"', RELAY_CLIENT)
        self.assertIn('"staging": "wss://voom-mt5-bridge-relay-staging.suwapat787.workers.dev/connect"', RELAY_CLIENT)
        self.assertIn('DEFAULT_LOCAL_PORTS = {"production": 8787, "staging": 8788}', RELAY_CLIENT)
        self.assertIn('MT5_BRIDGE_SECRETS_DIR', RELAY_CLIENT)
        self.assertNotIn('secret_root = secret_root / "staging"', RELAY_CLIENT)
        self.assertIn("127.0.0.1", RELAY_CLIENT)
        self.assertNotIn("voom.ai", RELAY_CLIENT.lower())
        self.assertIn("X-VOOM-TENANT-ID", RELAY_CLIENT)
        self.assertIn("Authorization", RELAY_CLIENT)
        self.assertIn('method="GET"', RELAY_CLIENT)
        self.assertNotIn('"/api/orders"', RELAY_CLIENT)

    def test_staging_launcher_uses_separate_secrets_and_staging_relay(self):
        self.assertIn("VOOM_BRIDGE_HOME", STAGING_LAUNCHER)
        self.assertIn("VOOM-Bridge", STAGING_LAUNCHER)
        self.assertIn(r"secrets\staging", STAGING_LAUNCHER)
        self.assertIn("MT5_BRIDGE_ENVIRONMENT = 'staging'", STAGING_LAUNCHER)
        self.assertIn("MT5_BRIDGE_LOCAL_PORT = '8788'", STAGING_LAUNCHER)
        self.assertIn("wss://voom-mt5-bridge-relay-staging.suwapat787.workers.dev/connect", STAGING_LAUNCHER)
        self.assertNotIn("wss://voom-mt5-bridge-relay.suwapat787.workers.dev/connect", STAGING_LAUNCHER)

    def test_staging_provisioner_is_isolated_from_production_credentials_and_workers(self):
        self.assertIn("VOOM-Bridge", STAGING_PROVISIONER)
        self.assertIn(r"secrets\staging", STAGING_PROVISIONER)
        self.assertIn("voom-mt5-bridge-relay-staging", STAGING_PROVISIONER)
        self.assertIn("voom-mt5-readonly-proxy-staging", STAGING_PROVISIONER)
        self.assertNotIn("'voom-mt5-bridge-relay'", STAGING_PROVISIONER)
        self.assertNotIn("'voom-mt5-readonly-proxy'", STAGING_PROVISIONER)
        self.assertIn("ConfirmSingleTenantRoute", STAGING_PROVISIONER)

    def test_bootstrap_supports_explicit_branch_and_environment_specific_ports(self):
        self.assertIn("[switch] $Staging", BOOTSTRAP)
        self.assertIn("[string] $Branch = 'main'", BOOTSTRAP)
        self.assertIn("$BridgePort = if ($Staging) { 8788 } else { 8787 }", BOOTSTRAP)
        self.assertIn("$restartArgs += @('-Branch', $Branch)", BOOTSTRAP)

    def test_staging_credentials_are_generated_locally_and_never_printed(self):
        self.assertIn("VOOM-Bridge", STAGING_CREDENTIALS)
        self.assertIn("secrets\\staging", STAGING_CREDENTIALS)
        self.assertIn("RandomNumberGenerator", STAGING_CREDENTIALS)
        self.assertIn("[string] $TenantId", STAGING_CREDENTIALS)
        self.assertIn("bridge_route_id", STAGING_CREDENTIALS)
        self.assertNotIn("[guid]::NewGuid()", STAGING_CREDENTIALS)
        self.assertIn("icacls.exe", STAGING_CREDENTIALS)
        self.assertIn("The bearer token was written to the protected token file and was not displayed.", STAGING_CREDENTIALS)
        self.assertNotIn("Write-Host $token", STAGING_CREDENTIALS)


    def test_quotes_do_not_mutate_market_watch_symbol_visibility(self):
        quotes = function_nodes()["quotes"]
        self.assertFalse(has_call(quotes, "symbol_select"))
        self.assertIn('detail="symbol_not_selected_in_terminal"', SOURCE)
        self.assertIn("if not info.visible:", SOURCE)

if __name__ == "__main__":
    unittest.main()
