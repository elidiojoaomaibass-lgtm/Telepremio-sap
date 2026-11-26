import re
p = r"C:\Users\joaom\.cursor\projects\c-Users-joaom-Telele-Sap\agent-tools\adf5bf12-ce77-4a6a-a771-7f8b65fb4602.txt"
text = open(p, encoding="utf-8", errors="ignore").read()
print("len", len(text))
# all template strings
strs = re.findall(r"`([^`]{4,400})`", text)
print("templates", len(strs))
for s in strs:
    if any(c.isalpha() for c in s) and not s.startswith("http://www.w3"):
        # skip svg path-ish
        if s.count(" ") > 0 or any(ord(ch) > 127 for ch in s) or s[0].isupper():
            print(s[:400])
            print("---")
