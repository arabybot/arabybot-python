import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

const config = await generateEslintConfig({
	enableTypescript: true,
})

// The tests are no part of the module and not in its tsconfig.
export default [{ ignores: ['tests/**'] }, ...config]
