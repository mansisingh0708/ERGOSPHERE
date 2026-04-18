import time
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:1234/v1",
    api_key="123456",
    timeout=5.0,
    max_retries=0
)
print("Sending request...")
try:
    client.chat.completions.create(
        model="local-model",
        messages=[{"role": "user", "content": "hello"}],
        max_tokens=10
    )
    print("Success")
except Exception as e:
    print("Exception caught:", type(e).__name__, str(e))
