plugin "terraform" {
  enabled = true
  preset  = "all"
}

# One .tf file and one README describe an example, so the layout rule of a module does not apply to it.
rule "terraform_standard_module_structure" {
  enabled = false
}
