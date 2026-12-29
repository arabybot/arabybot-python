from strands import Agent
from whatsapp_tools import send_whatsapp_template, whatsapp_templates

agent = Agent(
    tools=[whatsapp_templates, send_whatsapp_template],
    system_prompt=(
        "You tell customers about their orders on WhatsApp. "
        "Read the templates first, then send the one that fits."
    ),
)


def ask(prompt: str):
    result = agent(prompt)
    while result.stop_reason == "interrupt":
        answers = []
        for question in result.interrupts:
            print(f"\nTo {question.reason['to']}:\n{question.reason['text']}")
            answer = input("Send it? (y/n) ")
            answers.append({
                "interruptResponse": {
                    "interruptId": question.id,
                    "response": answer,
                }
            })
        result = agent(answers)
    return result


if __name__ == "__main__":
    ask("Tell Sara, +966 50 123 4567, that her order 1042 has left.")
