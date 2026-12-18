// PINWHEEL_PNET_A1_EXPLICIT_LOAD_V1
using System.Reflection;
using System.Runtime.Loader;
namespace Pinwheel.Runtime;
public static class DependencyProbe
{
    private static readonly string[] Names = { "QSL", "WildsEngine.Core", "Wilds.Entities", "WildsEngine.Discoveries", "WildsEngine.Qsl" };
    private static string FindDependencies()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder != null)
        {
            var candidate = Path.Combine(folder.FullName, "dependencies", "wilds");
            if (Directory.Exists(candidate)) return candidate;
            folder = folder.Parent;
        }
        throw new DirectoryNotFoundException("Pinwheel dependencies/wilds not found above application directory.");
    }
    public static object Inspect()
    {
        string directory;
        try { directory = FindDependencies(); }
        catch (Exception ex) { return new { status = "FAIL", error = ex.Message, assemblies = Array.Empty<object>() }; }
        var results = Names.Select(name => {
            var file = Path.Combine(directory, name + ".dll");
            try
            {
                if (!File.Exists(file)) throw new FileNotFoundException("Dependency snapshot missing", file);
                var identity = AssemblyName.GetAssemblyName(file);
                if (!string.Equals(identity.Name, name, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Assembly identity mismatch: " + identity.Name);
                var assembly = AssemblyLoadContext.Default.Assemblies.FirstOrDefault(a => a.GetName().Name == name)
                    ?? AssemblyLoadContext.Default.LoadFromAssemblyPath(file);
                return new { name, loaded = true, version = assembly.GetName().Version?.ToString(), error = (string?)null };
            }
            catch (Exception ex) { return new { name, loaded = false, version = (string?)null, error = ex.GetType().Name + ": " + ex.Message }; }
        }).ToArray();
        return new { status = results.All(x => x.loaded) ? "PASS" : "FAIL", assemblies = results };
    }
}