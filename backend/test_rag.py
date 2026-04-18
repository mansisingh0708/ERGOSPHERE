import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

import traceback
from ai_engine.rag import RAGPipeline

try:
    print(RAGPipeline().answer_question('what is poetry?'))
except Exception as e:
    traceback.print_exc()
