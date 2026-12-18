import * as vscode from 'vscode';
import { format, FormatOptionsWithLanguage, SqlLanguage } from 'sql-formatter';

// VSCode languageId -> sql-formatter dialect
const languages: Record<string, SqlLanguage> = {
	sql: 'sql',
	plsql: 'plsql',
	mysql: 'mysql',
	postgres: 'postgresql',
	hql: 'hive',
	'hive-sql': 'hive',
	snowflake: 'snowflake',
	'sql-bigquery': 'bigquery',
	sqlite: 'sqlite',
};

type Tabs = { tabSize?: number | string; insertSpaces?: boolean | string };

const getOptions = (
	cfg: vscode.WorkspaceConfiguration,
	tabs: Tabs,
	language: SqlLanguage
): FormatOptionsWithLanguage => ({
	language: language === 'sql' ? cfg.get<SqlLanguage>('SQLFlavourOverride') ?? 'sql' : language,
	...(cfg.get('ignoreTabSettings')
		? { tabWidth: cfg.get<number>('tabSizeOverride'), useTabs: !cfg.get('insertSpacesOverride') }
		: { tabWidth: Number(tabs.tabSize), useTabs: !tabs.insertSpaces }),
	keywordCase: cfg.get('keywordCase'),
	identifierCase: cfg.get('identifierCase'),
	dataTypeCase: cfg.get('dataTypeCase'),
	functionCase: cfg.get('functionCase'),
	indentStyle: cfg.get('indentStyle'),
	logicalOperatorNewline: cfg.get('logicalOperatorNewline'),
	expressionWidth: cfg.get('expressionWidth'),
	linesBetweenQueries: cfg.get('linesBetweenQueries'),
	denseOperators: cfg.get('denseOperators'),
	newlineBeforeSemicolon: cfg.get('newlineBeforeSemicolon'),
});

export function activate(context: vscode.ExtensionContext) {
	const provider = (language: SqlLanguage): vscode.DocumentFormattingEditProvider => ({
		provideDocumentFormattingEdits(document, options) {
			const cfg = vscode.workspace.getConfiguration('Prettier-SQL');
			try {
				const text = format(document.getText(), getOptions(cfg, options, language));
				const range = new vscode.Range(
					document.positionAt(0),
					document.lineAt(document.lineCount - 1).range.end
				);
				return [vscode.TextEdit.replace(range, text + (cfg.get('trailingNewline') ? '\n' : ''))];
			} catch (e) {
				vscode.window.showErrorMessage('Unable to format SQL:\n' + e);
				return [];
			}
		},
	});

	Object.entries(languages).forEach(([id, dialect]) =>
		context.subscriptions.push(
			vscode.languages.registerDocumentFormattingEditProvider(id, provider(dialect))
		)
	);

	context.subscriptions.push(
		vscode.commands.registerCommand('prettier-sql-vscode.format-selection', () => {
			const editor = vscode.window.activeTextEditor;
			if (!editor) return;
			const cfg = vscode.workspace.getConfiguration('Prettier-SQL');
			const opts = getOptions(cfg, editor.options, languages[editor.document.languageId] ?? 'sql');
			try {
				editor.edit(b =>
					editor.selections.forEach(s => b.replace(s, format(editor.document.getText(s), opts)))
				);
			} catch (e) {
				vscode.window.showErrorMessage('Unable to format SQL:\n' + e);
			}
		})
	);
}

export function deactivate() {}
