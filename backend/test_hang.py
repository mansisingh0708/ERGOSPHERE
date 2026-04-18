import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

import time
print(f"[{time.time()}] Starting RAG Pipeline test...")

try:
    print(f"[{time.time()}] Importing RAGPipeline...")
    from ai_engine.rag import RAGPipeline
    pipeline = RAGPipeline()
    
    print(f"[{time.time()}] Calling answer_question...")
    res = pipeline.answer_question('what is poetry?')
    print(f"[{time.time()}] Finished!")
    print(res)
except Exception as e:
    import traceback
    traceback.print_exc()
