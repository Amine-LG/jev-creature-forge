"""Explicit one-time history import: python -m backend.budget --import-ledger PATH."""
import argparse
from .config import LEDGER, PASS_ID, PASS_SOFT_CAP
from jev_lab.core import BudgetLedger

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--import-ledger")
    args = parser.parse_args()
    ledger = BudgetLedger(LEDGER, pass_id=PASS_ID, pass_cap=PASS_SOFT_CAP)
    if args.import_ledger:
        print({"imported_attempts": ledger.import_history(args.import_ledger)})
    print(ledger.counts())
