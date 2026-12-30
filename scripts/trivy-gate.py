import json
import sys

report_path = sys.argv[1]

with open(report_path, encoding="utf-8") as file:
    report = json.load(file)

findings = []

for result in report.get("Results") or []:
    target = result.get("Target", "")
    vulnerabilities = result.get("Vulnerabilities") or []

    for vuln in vulnerabilities:
        severity = vuln.get("Severity", "")
        fixed_version = vuln.get("FixedVersion", "")

        if severity in ("HIGH", "CRITICAL") and fixed_version:
            findings.append({
                "severity": severity,
                "target": target,
                "pkg": vuln.get("PkgName", ""),
                "installed": vuln.get("InstalledVersion", ""),
                "fixed": fixed_version,
                "cve": vuln.get("VulnerabilityID", ""),
            })

if findings:
    print(f"Gate failed: {len(findings)} fixable HIGH/CRITICAL vulnerabilities found.")
    for item in findings:
        print(
            f"[{item['severity']}] {item['cve']} | {item['pkg']} "
            f"{item['installed']} -> {item['fixed']} ({item['target']})"
        )
    sys.exit(1)

print("Gate passed: 0 fixable HIGH/CRITICAL vulnerabilities.")
