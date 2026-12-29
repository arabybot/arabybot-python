# WhatsApp tools for a Strands agent

Two tools for [Strands Agents](https://strandsagents.com): one lists the approved WhatsApp templates of your ArabyBot account, the other sends one of them. Before each message the agent stops, and a person reads the finished text and says yes or no.

The guide, with every step: https://arabybot.com/integrations/strands-agents?lang=en

```bash
pip install "strands-agents>=1.20,<2" arabybot
export ARABYBOT_SEND_KEY="your send key"
python agent.py
```

| File | What it holds |
| --- | --- |
| [`whatsapp_tools.py`](whatsapp_tools.py) | The two tools. Write the numbers the agent may message in `ALLOWED`. |
| [`agent.py`](agent.py) | An agent that uses them, and the question before each message. |
| [`test_whatsapp_tools.py`](test_whatsapp_tools.py) | The tests: a real agent loop, a scripted model and a local copy of the send API. No key and no message is needed. |

Strands uses Amazon Bedrock unless you give the agent another `model`. The send key comes from ArabyBot's dashboard, under Developer tools. Never put it in a prompt.

To run the tests: `pip install pytest`, then `pytest` in this folder.
