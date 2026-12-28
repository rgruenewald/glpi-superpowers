<?php

declare(strict_types=1);

use PhpParser\Node;
use PhpParser\Node\Expr;
use PhpParser\NodeFinder;
use PhpParser\NodeTraverser;
use PhpParser\NodeVisitor\NameResolver;
use PhpParser\ParserFactory;

function runtimeFiles(): iterable
{
    $root = 'plugins/superpowers';
    yield "$root/setup.php";
    yield "$root/hook.php";
    foreach (['ajax', 'front', 'inc', 'src'] as $dir) {
        $files = new RecursiveDirectoryIterator("$root/$dir", FilesystemIterator::SKIP_DOTS);
        foreach (new RecursiveIteratorIterator($files) as $file) {
            if ($file->isLink()) {
                throw new RuntimeException('Unexpected symlink');
            }
            if ($file->getExtension() === 'php') {
                yield $file->getPathname();
            }
        }
    }
}

function reviewCall(Node $node): ?string
{
    if ($node instanceof Expr\Eval_) {
        return 'eval';
    }
    if ($node instanceof Expr\ShellExec) {
        return 'backticks';
    }
    if (!$node instanceof Expr\FuncCall || !$node->name instanceof Node\Name || $node->isFirstClassCallable()) {
        return null;
    }
    $name = strtolower($node->name->toString());
    return match ($name) {
        'exec', 'system', 'passthru', 'shell_exec', 'proc_open', 'popen', 'pcntl_exec', 'unserialize' => $name,
        default => null,
    };
}

try {
    require __DIR__ . '/../../vendor/autoload.php';
    $parser = (new ParserFactory())->createForNewestSupportedVersion();
    $resolver = new NodeTraverser(new NameResolver());
    $finder = new NodeFinder();
    $files = match (array_slice($argv, 1)) {
        [] => runtimeFiles(),
        ['-'] => ['-'],
        default => throw new InvalidArgumentException('Expected no arguments or - for stdin'),
    };
    $count = $hits = 0;
    foreach ($files as $path) {
        $source = file_get_contents($path === '-' ? 'php://stdin' : $path);
        $nodes = $resolver->traverse($parser->parse($source));
        foreach ($finder->find($nodes, fn(Node $node) => reviewCall($node) !== null) as $node) {
            printf("%s:%d %s\n", $path, $node->getStartLine(), reviewCall($node));
            ++$hits;
        }
        ++$count;
    }
    fprintf(STDERR, "%d files, %d calls for review\n", $count, $hits);
    exit($hits ? 1 : 0);
} catch (Throwable $error) {
    fprintf(STDERR, "%s: %s\n", $path ?? 'probe', $error->getMessage());
    exit(2);
}
