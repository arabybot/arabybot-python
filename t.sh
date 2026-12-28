mkdir -p ../out; pip -q install tiktoken tokenizers huggingface_hub 2>&1 | tail -1
python m.py 2>&1
true
