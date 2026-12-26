plugin "terraform" {
  enabled = true
  preset  = "all"
}

plugin "aws" {
  enabled = true
  version = "0.50.0"
  source  = "github.com/terraform-linters/tflint-ruleset-aws"
}

# One .tf file describes an example, so the layout rule of a module does not apply to it.
rule "terraform_standard_module_structure" {
  enabled = false
}
