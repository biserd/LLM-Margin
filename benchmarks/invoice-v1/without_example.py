"""Repeat the original benchmark with only the worked example removed."""
import run

if __name__ == "__main__":
    run.PROMPT = run.PROMPT.replace("Example: Total 30.00, Paid 10.00, Due 20.00 -> 20.00\n", "")
    run.main()
