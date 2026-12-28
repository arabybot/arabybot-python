mkdir -p ../out; pip -q install tiktoken "tokenizers==0.21.4" "huggingface_hub<1" 2>&1 | tail -1
python -c "import tokenizers,tiktoken;print(tokenizers.__version__,tiktoken.__version__)"
python m.py 2>&1
true
