// Compares the package with the answers of github.com/arabybot/pg-arabic (cases.tsv: kind, text, option, answer) and with
// Intl.PluralRules. Run: elm make Main.elm --output=elm.js && node compare.js
const fs = require('fs')
const { Elm } = require('./elm.js')

const cases = fs.readFileSync('cases.tsv', 'utf8').split('\n').filter(Boolean).map((line) => line.split('\t'))
const expected = cases.map((line) => line[3])
const rules = new Intl.PluralRules('ar')
for (let number = 0; number <= 100000; number++) {
  cases.push(['plural', String(number)])
  expected.push(rules.select(number))
}

const app = Elm.Main.init()
app.ports.answers.subscribe((answers) => {
  const wrong = answers.map((answer, i) => [cases[i][0], cases[i][1], answer, expected[i]]).filter((line) => line[2] !== line[3])
  console.log(answers.length + ' cases, ' + wrong.length + ' differ')
  for (const line of wrong.slice(0, 30)) console.log(line.join(' | '))
  process.exitCode = wrong.length ? 1 : 0
})
app.ports.cases.send(cases.map(([kind, text]) => [kind, text]))
