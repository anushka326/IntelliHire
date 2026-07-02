import sys
import subprocess
import os

if __name__ == "__main__":
    # Resolve the path to the actual script in backend/scripts/rank.py
    current_dir = os.path.dirname(os.path.abspath(__file__))
    actual_script = os.path.join(current_dir, "backend", "scripts", "rank.py")
    
    cmd = [sys.executable, actual_script] + sys.argv[1:]
    res = subprocess.run(cmd)
    sys.exit(res.returncode)
