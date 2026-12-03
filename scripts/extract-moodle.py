"""Extract a plain-text question bank from a saved Moodle review.

Usage: python3 scripts/extract-moodle.py INPUT.html OUTPUT.json SET_ID
Requires beautifulsoup4. Use a new SET_ID for each distinct export.
"""
import argparse
import json
import re
from pathlib import Path

from bs4 import BeautifulSoup


def clean(text):
    return " ".join(text.split())


def extract(path, set_id):
    document = BeautifulSoup(path.read_bytes(), "html.parser")
    quiz = document.select(".que")
    if not quiz:
        raise ValueError("No Moodle questions found")
    questions = []
    for position, item in enumerate(quiz, 1):
        try:
            number = int(item.select_one(".qno").get_text(strip=True))
            prompt = item.select_one(".qtext")
            labels = item.select('.answer [data-region="answer-label"]')
            feedback = item.select_one(".rightanswer")
            if number != position or len(labels) != 3:
                raise ValueError("expected sequential numbering and three choices")
            if any(
                element.select_one("img, svg, math, sub, sup, audio, video, iframe, canvas, table")
                for element in [prompt, *labels]
            ):
                raise ValueError("contains formatting or media requiring manual conversion")
            options = []
            for label in labels:
                label.select_one(".answernumber").decompose()
                options.append(clean(label.get_text(" ", strip=True)))
            question = clean(prompt.get_text(" ", strip=True))
            prefix = "Správná odpověď je: "
            answer = clean(feedback.get_text(" ", strip=True))
            if not question or not all(options) or not answer.startswith(prefix):
                raise ValueError("missing question, option or official answer")
            answer = answer.removeprefix(prefix)
            matches = [
                str(index)
                for index, option in enumerate(options, 1)
                if answer in (option, option + ".")
            ]
            if len(matches) != 1:
                raise ValueError("official answer must match exactly one choice")
        except (AttributeError, ValueError) as error:
            raise ValueError(f"Question {position}: {error}") from error
        questions.append({
            "id": f"{set_id}-{number:02}",
            "question": question,
            "options": options,
            "correctAnswerId": matches[0],
        })
    return questions


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("set_id")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", args.set_id):
        parser.error("SET_ID must use lowercase ASCII letters, numbers and hyphens")
    questions = extract(args.input, args.set_id)
    args.output.write_text(json.dumps(questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Extracted {len(questions)} questions with verified Moodle answer matches.")
