import re
p = r"C:\Users\joaom\.cursor\projects\c-Users-joaom-Telele-Sap\agent-tools\fa63e472-13f0-41e2-b220-2d2584ede97a.txt"
text = open(p, encoding="utf-8", errors="ignore").read()
strs = re.findall(r"`([^`]{6,200})`", text)
strs2 = re.findall(r'"([^"\\]{6,200})"', text)
keys = [
    "Cadastro", "Sorteio", "WhatsApp", "prêmio", "premio", "Toyota", "wa.me",
    "pixel", "idade", "Prov", "Confirmar", "VSL", "youtube", "vimeo", "MT",
    "localStorage", "Parabéns", "ganhou", "prêmio", "Dados", "video", "https",
    "facebook", "Pixel", "Lead", "Purchase", "Complete", "número", "celular",
]
seen = set()
for s in strs + strs2:
    if s in seen:
        continue
    if any(k.lower() in s.lower() for k in keys):
        seen.add(s)
        print(s[:300])
        print("---")
print("COUNT", len(seen), "js_len", len(text))
